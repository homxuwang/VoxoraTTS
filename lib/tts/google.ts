import textToSpeech, { type TextToSpeechClient } from "@google-cloud/text-to-speech";
import {
  estimateGoogleCost,
  FREE_TIER_MAX_CHARS,
  normalizeTTSText,
} from "./billing";
import type {
  CostEstimate,
  SynthesizeRequest,
  SynthesizeResult,
  TTSProvider,
} from "./types";
import { getVoiceById } from "./voices";

let cachedGoogleClient: TextToSpeechClient | null = null;

interface ServiceAccountCredentials {
  project_id?: string;
  client_email?: string;
  private_key?: string;
}

function getGoogleTTSClient(): TextToSpeechClient {
  if (cachedGoogleClient) {
    return cachedGoogleClient;
  }

  // Option A: Full JSON or Base64-encoded service account key
  const rawJsonEnv = process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON;
  if (rawJsonEnv) {
    let parsed: ServiceAccountCredentials;
    try {
      const trimmed = rawJsonEnv.trim();
      const jsonStr = trimmed.startsWith("{")
        ? trimmed
        : Buffer.from(trimmed, "base64").toString("utf-8");
      parsed = JSON.parse(jsonStr) as ServiceAccountCredentials;
    } catch (error) {
      throw new Error(
        `Invalid GOOGLE_APPLICATION_CREDENTIALS_JSON: ${
          error instanceof Error ? error.message : String(error)
        }`
      );
    }

    cachedGoogleClient = new textToSpeech.TextToSpeechClient({
      projectId: parsed.project_id ?? process.env.GOOGLE_CLOUD_PROJECT_ID,
      credentials: {
        client_email: parsed.client_email,
        private_key: parsed.private_key?.replace(/\\n/g, "\n"),
      },
    });
    return cachedGoogleClient;
  }

  // Option B: Explicit Vercel-friendly individual env vars
  const projectId = process.env.GOOGLE_CLOUD_PROJECT_ID;
  const clientEmail = process.env.GOOGLE_CLOUD_CLIENT_EMAIL;
  const privateKey = process.env.GOOGLE_CLOUD_PRIVATE_KEY;

  if (clientEmail && privateKey) {
    cachedGoogleClient = new textToSpeech.TextToSpeechClient({
      projectId,
      credentials: {
        client_email: clientEmail,
        private_key: privateKey.replace(/\\n/g, "\n"),
      },
    });
    return cachedGoogleClient;
  }

  // Option C: Fallback to ADC (GOOGLE_APPLICATION_CREDENTIALS file path or GCP metadata)
  cachedGoogleClient = new textToSpeech.TextToSpeechClient();
  return cachedGoogleClient;
}

export class GoogleCloudTTSProvider implements TTSProvider {
  readonly name = "google" as const;
  readonly tier = "free" as const;
  readonly maxCharacters = FREE_TIER_MAX_CHARS;

  estimateCost(text: string): CostEstimate {
    return estimateGoogleCost(text);
  }

  async synthesize(request: SynthesizeRequest): Promise<SynthesizeResult> {
    const normalizedText = normalizeTTSText(request.text);
    const estimate = this.estimateCost(normalizedText);

    if (estimate.charCount === 0) {
      throw new Error("Input text must not be empty.");
    }

    if (estimate.charCount > this.maxCharacters) {
      throw new Error(
        `Free tier limit exceeded: maximum ${this.maxCharacters} characters per request (received ${estimate.charCount}).`
      );
    }

    const voiceMeta = getVoiceById(request.voiceId);
    const languageCode =
      request.languageCode ??
      voiceMeta?.languageCode ??
      request.voiceId.split("-").slice(0, 2).join("-");

    const speakingRate = request.extraParams?.speakingRate ?? 1.0;
    const pitch = request.extraParams?.pitch ?? 0.0;

    const client = getGoogleTTSClient();

    const [response] = await client.synthesizeSpeech({
      input: { text: normalizedText },
      voice: {
        languageCode,
        name: request.voiceId,
      },
      audioConfig: {
        audioEncoding: "MP3",
        speakingRate: Math.min(4.0, Math.max(0.25, speakingRate)),
        pitch: Math.min(20.0, Math.max(-20.0, pitch)),
      },
    });

    if (!response.audioContent) {
      throw new Error("Google Cloud TTS returned empty audio content.");
    }

    const audioBuffer =
      typeof response.audioContent === "string"
        ? Buffer.from(response.audioContent, "base64")
        : Buffer.from(response.audioContent);

    return {
      audioBuffer,
      contentType: "audio/mpeg",
      provider: this.name,
      voiceId: request.voiceId,
      charCount: estimate.charCount,
      billableUnits: estimate.billableUnits,
      creditsCost: 0,
    };
  }
}
