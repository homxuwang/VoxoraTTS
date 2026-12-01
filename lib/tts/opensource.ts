import {
  estimateGoogleCost,
  FREE_MASSIVE_MAX_CHARS,
  normalizeTTSText,
} from "./billing";
import type {
  CostEstimate,
  SynthesizeRequest,
  SynthesizeResult,
  TTSProvider,
} from "./types";

/**
 * Self-hosted Open-Source TTS provider for the Free Massive tier (high-volume / long-text fallback).
 *
 * Compatible with any OpenAI `/v1/audio/speech` compatible open-source TTS server:
 * - Kokoro-FastAPI (Kokoro-82M, recommended lightweight CPU/GPU server)
 * - OpenAI-Edge-TTS
 * - CosyVoice / ChatTTS / Fish-Speech / Piper (via OpenAI-compatible gateway)
 *
 * Environment variables:
 * - OPENSOURCE_TTS_BASE_URL (e.g. "https://kokoro.yourdomain.com/v1" or "https://kokoro.yourdomain.com")
 * - OPENSOURCE_TTS_API_KEY  (optional Bearer token if your endpoint requires auth)
 * - OPENSOURCE_TTS_MODEL    (optional, defaults to "kokoro")
 */
export class OpenSourceTTSProvider implements TTSProvider {
  readonly name = "opensource" as const;
  readonly tier = "free" as const;
  readonly maxCharacters = FREE_MASSIVE_MAX_CHARS;

  estimateCost(text: string): CostEstimate {
    return estimateGoogleCost(text);
  }

  async synthesize(request: SynthesizeRequest): Promise<SynthesizeResult> {
    const baseUrl = process.env.OPENSOURCE_TTS_BASE_URL?.trim();
    if (!baseUrl) {
      throw new Error(
        "Open-Source TTS endpoint is not configured. Set OPENSOURCE_TTS_BASE_URL (OpenAI-compatible /v1/audio/speech server such as Kokoro-FastAPI or CosyVoice)."
      );
    }

    const normalizedText = normalizeTTSText(request.text);
    const estimate = this.estimateCost(normalizedText);

    if (estimate.charCount === 0) {
      throw new Error("Input text must not be empty.");
    }

    if (estimate.charCount > this.maxCharacters) {
      throw new Error(
        `Free Massive tier limit exceeded: maximum ${this.maxCharacters} characters per request (received ${estimate.charCount}).`
      );
    }

    const cleanBase = baseUrl.replace(/\/+$/, "");
    const endpoint = cleanBase.endsWith("/audio/speech")
      ? cleanBase
      : cleanBase.endsWith("/v1")
        ? `${cleanBase}/audio/speech`
        : `${cleanBase}/v1/audio/speech`;

    const model =
      request.extraParams?.modelId?.trim() ||
      process.env.OPENSOURCE_TTS_MODEL?.trim() ||
      "kokoro";

    const apiKey = process.env.OPENSOURCE_TTS_API_KEY?.trim();
    const speed = Math.min(
      4.0,
      Math.max(0.25, request.extraParams?.speakingRate ?? 1.0)
    );

    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    if (apiKey) {
      headers.Authorization = `Bearer ${apiKey}`;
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
        `Open-Source TTS error (${response.status}): ${errBody.slice(0, 300)}`
      );
    }

    const arrayBuf = await response.arrayBuffer();
    if (arrayBuf.byteLength === 0) {
      throw new Error("Open-Source TTS returned an empty audio stream.");
    }

    return {
      audioBuffer: Buffer.from(arrayBuf),
      contentType: response.headers.get("content-type") || "audio/mpeg",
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
