import {
  estimateBreezeCost,
  normalizeTTSText,
  PRO_TIER_MAX_CHARS,
} from "./billing";
import { loadKeyPoolFromEnv, runWithBalancedAccounts } from "./loadbalancer";
import type {
  CostEstimate,
  SynthesizeRequest,
  SynthesizeResult,
  TTSProvider,
} from "./types";

const DEFAULT_MIMO_BASE_URL = "https://api.xiaomimimo.com";
const DEFAULT_MIMO_MODEL = "mimo-v2.5-tts";
const MIMO_VOICE_DESIGN_MODEL = "mimo-v2.5-tts-voicedesign";
export const MIMO_VOICE_DESIGN_ID = "mimo_voicedesign";

const MAX_RETRIES = 2;
const BASE_BACKOFF_MS = 600;
const MAX_BACKOFF_MS = 8_000;

/**
 * Loads 1..N Xiaomi MiMo API keys from:
 * - `MIMO_API_KEYS` (comma/newline separated)
 * - `MIMO_API_KEY_1..10`
 * - Legacy single `MIMO_API_KEY`
 */
export function loadMiMoAccountPool(): Array<{ id: string; value: string }> {
  return loadKeyPoolFromEnv({
    pluralEnv: "MIMO_API_KEYS",
    singularEnv: "MIMO_API_KEY",
    idPrefix: "mimo",
  });
}

interface MiMoChatCompletionResponse {
  id?: string;
  choices?: Array<{
    finish_reason?: string;
    message?: {
      content?: string;
      audio?: {
        id?: string;
        data?: string;
      };
    };
  }>;
  error?: {
    message?: string;
    code?: string;
  };
}

function parseRetryAfterMs(headers: Headers): number | null {
  const value = headers.get("retry-after");
  if (!value) return null;
  const seconds = Number(value);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.round(seconds * 1000);
  }
  const dateMs = Date.parse(value);
  if (!Number.isNaN(dateMs)) {
    return Math.max(0, dateMs - Date.now());
  }
  return null;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Xiaomi MiMo-TTS Provider (`mimo-v2.5-tts` / `mimo-v2.5-tts-voicedesign`).
 * Supports multi-account API key pools balanced by monthly character usage.
 */
export class MiMoTTSProvider implements TTSProvider {
  readonly name = "mimo" as const;
  readonly tier = "pro" as const;
  readonly maxCharacters = PRO_TIER_MAX_CHARS;

  estimateCost(text: string): CostEstimate {
    return estimateBreezeCost(text);
  }

  async synthesize(request: SynthesizeRequest): Promise<SynthesizeResult> {
    const accounts = loadMiMoAccountPool();
    if (accounts.length === 0) {
      throw new Error(
        "MIMO_API_KEY (or MIMO_API_KEYS / MIMO_API_KEY_1..3) is not configured. Get an API key from https://platform.xiaomimimo.com."
      );
    }

    const normalizedText = normalizeTTSText(request.text);
    const estimate = this.estimateCost(normalizedText);

    if (estimate.charCount === 0) {
      throw new Error("Input text must not be empty.");
    }

    if (estimate.charCount > this.maxCharacters) {
      throw new Error(
        `Paid tier limit exceeded: maximum ${this.maxCharacters} characters per request (received ${estimate.charCount}).`
      );
    }

    const baseUrl = (
      process.env.MIMO_API_BASE_URL || DEFAULT_MIMO_BASE_URL
    ).replace(/\/+$/, "");

    const isVoiceDesign = request.voiceId === MIMO_VOICE_DESIGN_ID;
    const model = isVoiceDesign
      ? MIMO_VOICE_DESIGN_MODEL
      : request.extraParams?.modelId ||
        process.env.MIMO_TTS_MODEL ||
        DEFAULT_MIMO_MODEL;

    // Build style / voice-design prompt in user message when provided or required
    const speedNote =
      request.extraParams?.speakingRate &&
      request.extraParams.speakingRate !== 1.0
        ? request.extraParams.speakingRate > 1.15
          ? "Speak at a brisk, energetic pace."
          : request.extraParams.speakingRate < 0.9
            ? "Speak slowly and deliberately."
            : ""
        : "";

    const rawInstruction = [
      request.extraParams?.instructions?.trim() || "",
      speedNote,
    ]
      .filter(Boolean)
      .join(" ");

    const messages: Array<{ role: "user" | "assistant"; content: string }> = [];

    if (isVoiceDesign) {
      messages.push({
        role: "user",
        content:
          rawInstruction ||
          "Warm, expressive studio narrator with natural breathing and balanced pace.",
      });
    } else if (rawInstruction) {
      messages.push({
        role: "user",
        content: rawInstruction,
      });
    }

    // Per Xiaomi MiMo-TTS protocol, target synthesis text is passed in the assistant role
    messages.push({
      role: "assistant",
      content: normalizedText,
    });

    const audioConfig: { format: "mp3"; voice?: string } = {
      format: "mp3",
    };

    if (!isVoiceDesign) {
      audioConfig.voice = request.voiceId || "mimo_default";
    }

    const payload = {
      model,
      messages,
      audio: audioConfig,
      stream: false,
    };

    const { result } = await runWithBalancedAccounts({
      provider: "mimo",
      bucket: isVoiceDesign ? "voicedesign" : "tts",
      accounts,
      charCount: estimate.charCount,
      execute: async (account) => {
        let lastError: unknown;

        for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
          try {
            const res = await fetch(`${baseUrl}/v1/chat/completions`, {
              method: "POST",
              headers: {
                "api-key": account.value,
                "Content-Type": "application/json",
                "Idempotency-Key": request.idempotencyKey,
              },
              body: JSON.stringify(payload),
            });

            if (res.status === 429 || res.status === 503) {
              if (attempt === MAX_RETRIES || accounts.length > 1) {
                const errText = await res.text().catch(() => "");
                throw new Error(
                  `MiMo TTS rate-limited/unavailable on ${account.id} (${res.status}): ${errText}`
                );
              }

              const retryAfterMs = parseRetryAfterMs(res.headers);
              const expDelay = Math.min(
                MAX_BACKOFF_MS,
                BASE_BACKOFF_MS * Math.pow(2, attempt)
              );
              const jitter = Math.floor(Math.random() * 250);
              await sleep(
                retryAfterMs !== null
                  ? Math.min(MAX_BACKOFF_MS, retryAfterMs + jitter)
                  : expDelay + jitter
              );
              continue;
            }

            const data = (await res.json().catch(() => null)) as
              | MiMoChatCompletionResponse
              | null;

            if (!res.ok) {
              const msg =
                data?.error?.message ||
                `MiMo TTS API error on ${account.id} (HTTP ${res.status})`;
              throw new Error(msg);
            }

            const audioBase64 = data?.choices?.[0]?.message?.audio?.data;
            if (!audioBase64) {
              throw new Error(
                `MiMo TTS API returned empty audio payload on ${account.id}.`
              );
            }

            const audioBuffer = Buffer.from(audioBase64, "base64");
            if (audioBuffer.byteLength === 0) {
              throw new Error(
                `Decoded MiMo TTS audio buffer is empty on ${account.id}.`
              );
            }

            return {
              audioBuffer,
              upstreamJobId:
                data?.choices?.[0]?.message?.audio?.id ?? data?.id ?? null,
            };
          } catch (error) {
            lastError = error;
            if (attempt === MAX_RETRIES) {
              throw error;
            }
            if (error instanceof TypeError) {
              await sleep(BASE_BACKOFF_MS * Math.pow(2, attempt));
              continue;
            }
            throw error;
          }
        }

        throw lastError instanceof Error
          ? lastError
          : new Error(`MiMo TTS synthesis failed on ${account.id}.`);
      },
    });

    return {
      audioBuffer: result.audioBuffer,
      contentType: "audio/mpeg",
      provider: this.name,
      voiceId: request.voiceId,
      charCount: estimate.charCount,
      billableUnits: estimate.billableUnits,
      creditsCost: estimate.credits,
      upstreamJobId: result.upstreamJobId,
    };
  }
}
