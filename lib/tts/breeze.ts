import {
  BreezeBlueAPIError,
  BreezeBlueClient,
  BreezeBlueRateLimitError,
  BreezeBlueServiceUnavailableError,
  VOICE_LANGUAGE_CODES,
  type TextToSpeechRequest,
} from "@breeze.blue/sdk";
import {
  BREEZE_MAX_CHARS,
  estimateBreezeCost,
  normalizeTTSText,
} from "./billing";
import { loadKeyPoolFromEnv, runWithBalancedAccounts } from "./loadbalancer";
import type {
  CostEstimate,
  SynthesizeRequest,
  SynthesizeResult,
  TTSProvider,
} from "./types";

const MAX_RETRIES = 2;
const BASE_BACKOFF_MS = 600;
const MAX_BACKOFF_MS = 10_000;

const clientCache = new Map<string, BreezeBlueClient>();
const BREEZE_LANGUAGE_SET = new Set<string>(VOICE_LANGUAGE_CODES);

/**
 * BreezeBlue API requires 2-character ISO-639-1 language codes (e.g. "en", "zh", "ja"),
 * rejecting BCP-47 tags like "en-US" or "zh-CN" with "String should have at most 2 characters".
 */
export function normalizeBreezeLanguageCode(
  code?: string
): string | undefined {
  if (!code) return undefined;
  const lower = code.trim().toLowerCase();
  if (!lower) return undefined;

  if (
    lower.startsWith("zh") ||
    lower.startsWith("cmn") ||
    lower.startsWith("yue")
  ) {
    return "zh";
  }

  const primary = lower.split(/[-_]/)[0] ?? "";
  if (BREEZE_LANGUAGE_SET.has(primary)) {
    return primary;
  }

  return undefined;
}

/**
 * Loads 1..N BreezeBlue API keys from:
 * - `BREEZE_API_KEYS` (comma/newline separated)
 * - `BREEZE_API_KEY_1..10`
 * - Legacy single `BREEZE_API_KEY`
 */
export function loadBreezeAccountPool(): Array<{ id: string; value: string }> {
  return loadKeyPoolFromEnv({
    pluralEnv: "BREEZE_API_KEYS",
    singularEnv: "BREEZE_API_KEY",
    idPrefix: "breeze",
  });
}

function getBreezeClient(apiKey: string): BreezeBlueClient {
  const existing = clientCache.get(apiKey);
  if (existing) return existing;

  const client = new BreezeBlueClient({
    apiKey,
    baseUrl: process.env.BREEZE_API_BASE_URL || undefined,
    timeout: 45_000,
  });
  clientCache.set(apiKey, client);
  return client;
}

function parseRetryAfterMs(error: unknown): number | null {
  if (error instanceof BreezeBlueRateLimitError && error.retryAfter !== null) {
    return Math.max(0, Math.round(error.retryAfter * 1000));
  }

  if (error instanceof BreezeBlueAPIError) {
    const header = error.headers.get("retry-after");
    if (!header) return null;

    const seconds = Number(header);
    if (Number.isFinite(seconds) && seconds >= 0) {
      return Math.round(seconds * 1000);
    }

    const parsedDate = Date.parse(header);
    if (!Number.isNaN(parsedDate)) {
      return Math.max(0, parsedDate - Date.now());
    }
  }

  return null;
}

function isRetryableBreezeError(error: unknown): boolean {
  if (error instanceof BreezeBlueRateLimitError) {
    return true;
  }
  if (error instanceof BreezeBlueServiceUnavailableError) {
    return true;
  }
  if (error instanceof BreezeBlueAPIError) {
    return (
      error.status === 429 ||
      error.status === 503 ||
      error.code === "GENERATION_CONCURRENCY_EXCEEDED"
    );
  }
  return false;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class BreezeBlueTTSProvider implements TTSProvider {
  readonly name = "breeze" as const;
  readonly tier = "pro" as const;
  readonly maxCharacters = BREEZE_MAX_CHARS;

  estimateCost(text: string): CostEstimate {
    return estimateBreezeCost(text);
  }

  async synthesize(request: SynthesizeRequest): Promise<SynthesizeResult> {
    const accounts = loadBreezeAccountPool();
    if (accounts.length === 0) {
      throw new Error(
        "BREEZE_API_KEY (or BREEZE_API_KEYS / BREEZE_API_KEY_1..3) is not configured."
      );
    }

    const normalizedText = normalizeTTSText(request.text);
    const estimate = this.estimateCost(normalizedText);

    if (estimate.charCount === 0) {
      throw new Error("Input text must not be empty.");
    }

    if (estimate.charCount > this.maxCharacters) {
      throw new Error(
        `BreezeBlue limit exceeded: maximum ${this.maxCharacters} characters per request (received ${estimate.charCount}).`
      );
    }

    if (!request.idempotencyKey) {
      throw new Error("An idempotencyKey (UUID) is required for BreezeBlue synthesis.");
    }

    const normalizedLang = normalizeBreezeLanguageCode(request.languageCode);
    // Per BreezeBlue docs, `breeze-tts-2` only supports explicit `en`/`zh`;
    // all other 51 languages (ja, ko, fr, de, es, etc.) require `breeze-tts-2-multilingual`.
    const resolvedModelId =
      request.extraParams?.modelId?.trim() ||
      (normalizedLang === "en" || normalizedLang === "zh"
        ? "breeze-tts-2"
        : "breeze-tts-2-multilingual");

    const voiceSettings: NonNullable<TextToSpeechRequest["voiceSettings"]> = {};
    if (typeof request.extraParams?.speakingRate === "number") {
      voiceSettings.speed = Math.min(
        2.0,
        Math.max(0.5, request.extraParams.speakingRate)
      );
    }
    if (typeof request.extraParams?.volume === "number") {
      voiceSettings.volume = Math.min(
        2.0,
        Math.max(0.01, request.extraParams.volume)
      );
    }
    if (typeof request.extraParams?.guidanceScale === "number") {
      voiceSettings.guidanceScale = Math.min(
        10.0,
        Math.max(1.0, request.extraParams.guidanceScale)
      );
    }

    const payload: TextToSpeechRequest = {
      text: normalizedText,
      modelId: resolvedModelId,
      languageCode: normalizedLang,
      instructions: request.extraParams?.instructions?.trim() || undefined,
      ...(Object.keys(voiceSettings).length > 0 ? { voiceSettings } : {}),
    };

    const { result } = await runWithBalancedAccounts({
      provider: "breeze",
      bucket: "default",
      accounts,
      charCount: estimate.charCount,
      execute: async (account) => {
        const client = getBreezeClient(account.value);
        let lastError: unknown;

        for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
          try {
            const audioResponse = await client.textToSpeech.convert(
              request.voiceId,
              payload,
              {
                outputFormat: request.outputFormat ?? "mp3",
                headers: {
                  "Idempotency-Key": request.idempotencyKey,
                },
              }
            );

            const bytes = await audioResponse.bytes();
            if (!bytes || bytes.byteLength === 0) {
              throw new Error(
                `BreezeBlue API returned empty audio payload on ${account.id}.`
              );
            }

            return {
              audioBuffer: Buffer.from(bytes),
              contentType: audioResponse.contentType || "audio/mpeg",
              upstreamJobId: audioResponse.historyItemId,
            };
          } catch (error) {
            lastError = error;

            if (
              !isRetryableBreezeError(error) ||
              attempt === MAX_RETRIES ||
              accounts.length > 1
            ) {
              throw error;
            }

            const retryAfterMs = parseRetryAfterMs(error);
            const exponentialDelay = Math.min(
              MAX_BACKOFF_MS,
              BASE_BACKOFF_MS * Math.pow(2, attempt)
            );
            const jitter = Math.floor(Math.random() * 250);
            const delayMs =
              retryAfterMs !== null
                ? Math.min(MAX_BACKOFF_MS, retryAfterMs + jitter)
                : exponentialDelay + jitter;

            await sleep(delayMs);
          }
        }

        throw lastError instanceof Error
          ? lastError
          : new Error(`BreezeBlue synthesis failed on ${account.id}.`);
      },
    });

    return {
      audioBuffer: result.audioBuffer,
      contentType: result.contentType,
      provider: this.name,
      voiceId: request.voiceId,
      charCount: estimate.charCount,
      billableUnits: estimate.billableUnits,
      creditsCost: estimate.credits,
      upstreamJobId: result.upstreamJobId,
    };
  }
}
