import {
  estimateGoogleCost,
  FREE_MASSIVE_MAX_CHARS,
  normalizeTTSText,
} from "./billing";
import { loadKeyPoolFromEnv, runWithBalancedAccounts } from "./loadbalancer";
import type {
  CostEstimate,
  SynthesizeRequest,
  SynthesizeResult,
  TTSProvider,
} from "./types";
import { stripInlineAudioTags } from "./voices";

export interface OpenSourceTTSNode {
  id: string;
  baseUrl: string;
  apiKey?: string;
}

/**
 * Loads 1..N Open-Source TTS endpoints from:
 * - `OPENSOURCE_TTS_BASE_URLS` (comma/newline-separated)
 * - `OPENSOURCE_TTS_BASE_URL_1..10` (+ optional `OPENSOURCE_TTS_API_KEY_1..10`)
 * - Legacy single `OPENSOURCE_TTS_BASE_URL` (+ optional `OPENSOURCE_TTS_API_KEY`)
 */
export function loadOpenSourceNodePool(): OpenSourceTTSNode[] {
  const urls = loadKeyPoolFromEnv({
    pluralEnv: "OPENSOURCE_TTS_BASE_URLS",
    singularEnv: "OPENSOURCE_TTS_BASE_URL",
    idPrefix: "opensource",
  });

  const pluralKeys = (process.env.OPENSOURCE_TTS_API_KEYS || "")
    .split(/[\n,]+/)
    .map((s) => s.trim());

  return urls.map((item, idx) => {
    const matchNum = item.id.match(/-(\d+)$/);
    const numberedKey = matchNum
      ? process.env[`OPENSOURCE_TTS_API_KEY_${matchNum[1]}`]?.trim()
      : undefined;
    const apiKey =
      numberedKey ||
      pluralKeys[idx] ||
      process.env.OPENSOURCE_TTS_API_KEY?.trim() ||
      undefined;

    return {
      id: item.id,
      baseUrl: item.value,
      apiKey,
    };
  });
}

/**
 * Self-hosted Open-Source TTS provider for the Free Massive tier (high-volume / long-text fallback).
 * Supports multi-node load balancing across multiple self-hosted Kokoro / CosyVoice / Edge-TTS servers.
 */
export class OpenSourceTTSProvider implements TTSProvider {
  readonly name = "opensource" as const;
  readonly tier = "free" as const;
  readonly maxCharacters = FREE_MASSIVE_MAX_CHARS;

  estimateCost(text: string): CostEstimate {
    return estimateGoogleCost(text);
  }

  async synthesize(request: SynthesizeRequest): Promise<SynthesizeResult> {
    const nodes = loadOpenSourceNodePool();
    if (nodes.length === 0) {
      throw new Error(
        "Open-Source TTS endpoint is not configured. Set OPENSOURCE_TTS_BASE_URL (or OPENSOURCE_TTS_BASE_URLS) for an OpenAI-compatible /v1/audio/speech server."
      );
    }

    const normalizedText = normalizeTTSText(stripInlineAudioTags(request.text));
    const estimate = this.estimateCost(normalizedText);

    if (estimate.charCount === 0) {
      throw new Error("Input text must not be empty.");
    }

    if (estimate.charCount > this.maxCharacters) {
      throw new Error(
        `Free Massive tier limit exceeded: maximum ${this.maxCharacters} characters per request (received ${estimate.charCount}).`
      );
    }

    const model =
      request.extraParams?.modelId?.trim() ||
      process.env.OPENSOURCE_TTS_MODEL?.trim() ||
      "kokoro";

    const speed = Math.min(
      4.0,
      Math.max(0.25, request.extraParams?.speakingRate ?? 1.0)
    );

    const { result } = await runWithBalancedAccounts({
      provider: "opensource",
      bucket: "default",
      accounts: nodes,
      charCount: estimate.charCount,
      execute: async (node) => {
        const cleanBase = node.baseUrl.replace(/\/+$/, "");
        const endpoint = cleanBase.endsWith("/audio/speech")
          ? cleanBase
          : cleanBase.endsWith("/v1")
            ? `${cleanBase}/audio/speech`
            : `${cleanBase}/v1/audio/speech`;

        const headers: Record<string, string> = {
          "Content-Type": "application/json",
        };
        if (node.apiKey) {
          headers.Authorization = `Bearer ${node.apiKey}`;
        }

        const response = await fetch(endpoint, {
          method: "POST",
          headers,
          body: JSON.stringify({
            model,
            input: normalizedText,
            voice: request.voiceId,
            response_format: "mp3",
            speed,
          }),
        });

        if (!response.ok) {
          const errBody = await response.text().catch(() => "");
          throw new Error(
            `Open-Source TTS error on ${node.id} (${response.status}): ${errBody.slice(0, 300)}`
          );
        }

        const arrayBuf = await response.arrayBuffer();
        if (arrayBuf.byteLength === 0) {
          throw new Error(
            `Open-Source TTS returned an empty audio stream on ${node.id}.`
          );
        }

        return {
          audioBuffer: Buffer.from(arrayBuf),
          contentType: response.headers.get("content-type") || "audio/mpeg",
        };
      },
    });

    return {
      audioBuffer: result.audioBuffer,
      contentType: result.contentType,
      provider: this.name,
      voiceId: request.voiceId,
      charCount: estimate.charCount,
      billableUnits: estimate.billableUnits,
      creditsCost: 0,
    };
  }
}

/**
 * Picks a sensible Open-Source TTS voice ID when auto-falling back from a Google
 * Free Massive voice during a Google Cloud quota (429) spike.
 */
export function resolveOpenSourceFallbackVoice(languageCode: string): string {
  const lower = languageCode.toLowerCase();
  if (lower.startsWith("cmn") || lower.startsWith("zh") || lower.startsWith("yue")) {
    return "zf_xiaoxiao";
  }
  return "af_heart";
}
