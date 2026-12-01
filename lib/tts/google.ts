import {
  estimateGoogleCost,
  FREE_MASSIVE_MAX_CHARS,
  getMaxCharsForVoice,
  normalizeTTSText,
} from "./billing";
import type {
  CostEstimate,
  SynthesizeRequest,
  SynthesizeResult,
  TTSProvider,
} from "./types";
import { getVoiceById } from "./voices";

interface ServiceAccountCredentials {
  client_email: string;
  private_key: string;
}

let cachedAccessToken: { token: string; expiresAtMs: number } | null = null;

function loadServiceAccountCredentials(): ServiceAccountCredentials {
  const rawJsonEnv = process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON;
  if (rawJsonEnv) {
    const trimmed = rawJsonEnv.trim();
    const jsonStr = trimmed.startsWith("{")
      ? trimmed
      : Buffer.from(trimmed, "base64").toString("utf-8");
    const parsed = JSON.parse(jsonStr) as Partial<ServiceAccountCredentials>;
    if (!parsed.client_email || !parsed.private_key) {
      throw new Error(
        "GOOGLE_APPLICATION_CREDENTIALS_JSON must contain client_email and private_key."
      );
    }
    return {
      client_email: parsed.client_email,
      private_key: parsed.private_key.replace(/\\n/g, "\n"),
    };
  }

  const clientEmail = process.env.GOOGLE_CLOUD_CLIENT_EMAIL;
  const privateKey = process.env.GOOGLE_CLOUD_PRIVATE_KEY;

  if (!clientEmail || !privateKey) {
    throw new Error(
      "Google Cloud TTS credentials are not configured. Set GOOGLE_CLOUD_CLIENT_EMAIL and GOOGLE_CLOUD_PRIVATE_KEY (or GOOGLE_APPLICATION_CREDENTIALS_JSON)."
    );
  }

  return {
    client_email: clientEmail,
    private_key: privateKey.replace(/\\n/g, "\n"),
  };
}

function toBase64Url(input: string | Uint8Array): string {
  const buf = typeof input === "string" ? Buffer.from(input, "utf8") : Buffer.from(input);
  return buf
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

function pemToArrayBuffer(pem: string): ArrayBuffer {
  const cleaned = pem
    .replace(/-----BEGIN PRIVATE KEY-----/g, "")
    .replace(/-----END PRIVATE KEY-----/g, "")
    .replace(/\s+/g, "");
  const bytes = new Uint8Array(Buffer.from(cleaned, "base64"));
  return bytes.buffer.slice(
    bytes.byteOffset,
    bytes.byteOffset + bytes.byteLength
  ) as ArrayBuffer;
}

/**
 * Mints a short-lived Google OAuth2 access token directly via Web Crypto RS256 JWT.
 * 100% compatible with Cloudflare Workers (zero gRPC / protobuf native dependencies).
 */
async function getGoogleAccessToken(): Promise<string> {
  if (cachedAccessToken && Date.now() < cachedAccessToken.expiresAtMs - 60_000) {
    return cachedAccessToken.token;
  }

  const creds = loadServiceAccountCredentials();
  const nowSec = Math.floor(Date.now() / 1000);

  const header = toBase64Url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claimSet = toBase64Url(
    JSON.stringify({
      iss: creds.client_email,
      scope: "https://www.googleapis.com/auth/cloud-platform",
      aud: "https://oauth2.googleapis.com/token",
      iat: nowSec,
      exp: nowSec + 3600,
    })
  );

  const signingInput = `${header}.${claimSet}`;
  const cryptoKey = await crypto.subtle.importKey(
    "pkcs8",
    pemToArrayBuffer(creds.private_key),
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"]
  );

  const signature = await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5",
    cryptoKey,
    new TextEncoder().encode(signingInput)
  );

  const assertion = `${signingInput}.${toBase64Url(new Uint8Array(signature))}`;

  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }).toString(),
  });

  if (!tokenRes.ok) {
    const errText = await tokenRes.text().catch(() => "");
    throw new Error(`Google OAuth2 token exchange failed (${tokenRes.status}): ${errText}`);
  }

  const tokenJson = (await tokenRes.json()) as {
    access_token?: string;
    expires_in?: number;
  };

  if (!tokenJson.access_token) {
    throw new Error("Google OAuth2 response did not contain access_token.");
  }

  cachedAccessToken = {
    token: tokenJson.access_token,
    expiresAtMs: Date.now() + (tokenJson.expires_in ?? 3600) * 1000,
  };

  return cachedAccessToken.token;
}

export class GoogleCloudTTSProvider implements TTSProvider {
  readonly name = "google" as const;
  readonly tier = "free" as const;
  readonly maxCharacters = FREE_MASSIVE_MAX_CHARS;

  estimateCost(text: string): CostEstimate {
    return estimateGoogleCost(text);
  }

  async synthesize(request: SynthesizeRequest): Promise<SynthesizeResult> {
    const normalizedText = normalizeTTSText(request.text);
    const estimate = this.estimateCost(normalizedText);

    if (estimate.charCount === 0) {
      throw new Error("Input text must not be empty.");
    }

    const voiceMeta = getVoiceById(request.voiceId);
    const voiceMaxChars = getMaxCharsForVoice(
      "google",
      request.voiceId,
      voiceMeta?.freeChannel
    );

    if (estimate.charCount > voiceMaxChars) {
      throw new Error(
        `Free tier limit exceeded: maximum ${voiceMaxChars} characters per request for this voice (received ${estimate.charCount}).`
      );
    }

    const languageCode =
      request.languageCode ??
      voiceMeta?.languageCode ??
      request.voiceId.split("-").slice(0, 2).join("-");

    const isChirp3HD = request.voiceId.includes("-Chirp3-HD-");
    const speakingRate = request.extraParams?.speakingRate ?? 1.0;
    const pitch = request.extraParams?.pitch ?? 0.0;

    // Google Cloud Chirp 3: HD voices do not accept `pitch` and support speakingRate in [0.25, 2.0].
    const audioConfig: Record<string, unknown> = isChirp3HD
      ? {
          audioEncoding: "MP3",
          speakingRate: Math.min(2.0, Math.max(0.25, speakingRate)),
        }
      : {
          audioEncoding: "MP3",
          speakingRate: Math.min(4.0, Math.max(0.25, speakingRate)),
          pitch: Math.min(20.0, Math.max(-20.0, pitch)),
        };

    const accessToken = await getGoogleAccessToken();

    const response = await fetch(
      "https://texttospeech.googleapis.com/v1/text:synthesize",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          input: { text: normalizedText },
          voice: {
            languageCode,
            name: request.voiceId,
          },
          audioConfig,
        }),
      }
    );

    if (!response.ok) {
      const errBody = await response.text().catch(() => "");
      throw new Error(`Google Cloud TTS REST error (${response.status}): ${errBody}`);
    }

    const data = (await response.json()) as { audioContent?: string };
    if (!data.audioContent) {
      throw new Error("Google Cloud TTS returned empty audio content.");
    }

    const audioBuffer = Buffer.from(data.audioContent, "base64");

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
