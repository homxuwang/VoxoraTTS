import {
  BreezeBlueAPIError,
  BreezeBlueClient,
  BreezeBlueRateLimitError,
  BreezeBlueServiceUnavailableError,
  type TextToSpeechRequest,
} from "@breeze.blue/sdk";
import {
  estimateBreezeCost,
  normalizeTTSText,
  PRO_TIER_MAX_CHARS,
} from "./billing";
import type {
  CostEstimate,
  SynthesizeRequest,
  SynthesizeResult,
  TTSProvider,
} from "./types";

const MAX_RETRIES = 4;
const BASE_BACKOFF_MS = 600;
const MAX_BACKOFF_MS = 12_000;

let cachedBreezeClient: BreezeBlueClient | null = null;

function getBreezeClient(): BreezeBlueClient {
  if (cachedBreezeClient) {
    return cachedBreezeClient;
  }

  const apiKey = process.env.BREEZE_API_KEY;
  if (!apiKey) {
    throw new Error("BREEZE_API_KEY is not configured.");
  }

  cachedBreezeClient = new BreezeBlueClient({
    apiKey,
    baseUrl: process.env.BREEZE_API_BASE_URL || undefined,
    timeout: 45_000,
  });

  return cachedBreezeClient;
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
  readonly maxCharacters = PRO_TIER_MAX_CHARS;

  estimateCost(text: string): CostEstimate {
    return estimateBreezeCost(text);
  }

  async synthesize(request: SynthesizeRequest): Promise<SynthesizeResult> {
    const normalizedText = normalizeTTSText(request.text);
    const estimate = this.estimateCost(normalizedText);

    if (estimate.charCount === 0) {
      throw new Error("Input text must not be empty.");
    }

    if (estimate.charCount > this.maxCharacters) {
      throw new Error(
        `Pro tier limit exceeded: maximum ${this.maxCharacters} characters per request (received ${estimate.charCount}).`
      );
    }

    if (!request.idempotencyKey) {
      throw new Error("An idempotencyKey (UUID) is required for BreezeBlue synthesis.");
    }

    const client = getBreezeClient();

    const payload: TextToSpeechRequest = {
      text: normalizedText,
      modelId: request.extraParams?.modelId ?? "breeze-tts-2",
      languageCode: request.languageCode,
      instructions: request.extraParams?.instructions?.trim() || undefined,
      voiceSettings: {
        speed: request.extraParams?.speakingRate,
        volume: request.extraParams?.volume,
        guidanceScale: request.extraParams?.guidanceScale,
      },
    };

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
          throw new Error("BreezeBlue API returned empty audio payload.");
        }

        return {
          audioBuffer: Buffer.from(bytes),
          contentType: audioResponse.contentType || "audio/mpeg",
          provider: this.name,
          voiceId: request.voiceId,
          charCount: estimate.charCount,
          billableUnits: estimate.billableUnits,
          creditsCost: estimate.credits,
          upstreamJobId: audioResponse.historyItemId,
        };
      } catch (error) {
        lastError = error;

        if (!isRetryableBreezeError(error) || attempt === MAX_RETRIES) {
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
      : new Error("BreezeBlue synthesis failed after maximum retries.");
  }
}
