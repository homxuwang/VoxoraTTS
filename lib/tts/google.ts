import {
  estimateGoogleCost,
  FREE_MASSIVE_MAX_CHARS,
  getMaxCharsForVoice,
  normalizeTTSText,
} from "./billing";
import {
  concatMp3Buffers,
  isGoogleSentenceTooLongError,
  prepareGoogleTTSText,
  splitTextIntoGoogleChunks,
} from "./google-text";
import {
  loadKeyPoolFromEnv,
  NonRetryableProviderError,
  runWithBalancedAccounts,
} from "./loadbalancer";
import type {
  CostEstimate,
  SynthesizeRequest,
  SynthesizeResult,
  TTSProvider,
} from "./types";
import { getVoiceById, stripInlineAudioTags } from "./voices";

export type GoogleTTSAccount =
  | {
      id: string;
      authType: "api_key";
      apiKey: string;
    }
  | {
      id: string;
      authType: "service_account";
      client_email: string;
      private_key: string;
    };

const accessTokenCache = new Map<
  string,
  { token: string; expiresAtMs: number }
>();

function parseServiceAccountJson(
  raw: string,
  fallbackId: string
): Extract<GoogleTTSAccount, { authType: "service_account" }> {
  let cleaned = raw.replace(/^\uFEFF/, "").trim();
  if (
    (cleaned.startsWith('"') && cleaned.endsWith('"')) ||
    (cleaned.startsWith("'") && cleaned.endsWith("'"))
  ) {
    cleaned = cleaned.slice(1, -1).trim();
  }

  const jsonStr = cleaned.startsWith("{")
    ? cleaned
    : Buffer.from(cleaned.replace(/\s+/g, ""), "base64").toString("utf-8");
  const parsed = JSON.parse(jsonStr) as {
    id?: string;
    client_email?: string;
    private_key?: string;
  };
  if (!parsed.client_email || !parsed.private_key) {
    throw new Error(
      `Google service account (${fallbackId}) must contain client_email and private_key.`
    );
  }
  return {
    id: parsed.id?.trim() || fallbackId,
    authType: "service_account",
    client_email: parsed.client_email.trim(),
    private_key: parsed.private_key.replace(/\\n/g, "\n"),
  };
}

/**
 * Loads all configured Google Cloud TTS accounts (1 to 10+ accounts).
 *
 * Supported Cloudflare Dashboard / Wrangler Secrets formats (can be mixed; deduplicated):
 * 1. Simple API Keys (easiest in Cloudflare Dashboard UI — uses `X-Goog-Api-Key` header):
 *    - `GOOGLE_TTS_API_KEYS` = "AIzaSy...1,AIzaSy...2,AIzaSy...3"
 *    - `GOOGLE_TTS_API_KEY_1` .. `_10` (or `GOOGLE_CLOUD_API_KEY_1` .. `_10`)
 *    - `GOOGLE_TTS_API_KEY` or `GOOGLE_CLOUD_API_KEY`
 * 2. Service Account JSON / Base64 (Option A):
 *    - `GOOGLE_APPLICATION_CREDENTIALS_JSON_1` .. `_10`
 *    - `GOOGLE_CLOUD_CREDENTIALS_POOL` (JSON array or Base64 JSON array)
 *    - `GOOGLE_CLOUD_CLIENT_EMAIL_1..10` + `GOOGLE_CLOUD_PRIVATE_KEY_1..10`
 *    - Legacy single `GOOGLE_APPLICATION_CREDENTIALS_JSON` / `GOOGLE_CLOUD_CLIENT_EMAIL` + `GOOGLE_CLOUD_PRIVATE_KEY`
 */
export function loadGoogleAccountPool(): GoogleTTSAccount[] {
  const accounts: GoogleTTSAccount[] = [];
  const seenKeys = new Set<string>();

  const pushUnique = (acct: GoogleTTSAccount) => {
    const dedupeKey =
      acct.authType === "api_key"
        ? `key:${acct.apiKey}`
        : `sa:${acct.client_email.toLowerCase()}`;
    if (seenKeys.has(dedupeKey)) return;
    seenKeys.add(dedupeKey);
    accounts.push(acct);
  };

  // 1. Simple Google Cloud API Keys (GOOGLE_TTS_API_KEYS / _1..10 / GOOGLE_CLOUD_API_KEY*)
  const ttsApiKeys = loadKeyPoolFromEnv({
    pluralEnv: "GOOGLE_TTS_API_KEYS",
    singularEnv: "GOOGLE_TTS_API_KEY",
    idPrefix: "google-key",
  });
  for (const item of ttsApiKeys) {
    pushUnique({ id: item.id, authType: "api_key", apiKey: item.value });
  }

  const cloudApiKeys = loadKeyPoolFromEnv({
    pluralEnv: "GOOGLE_CLOUD_API_KEYS",
    singularEnv: "GOOGLE_CLOUD_API_KEY",
    idPrefix: "google-key",
  });
  for (const item of cloudApiKeys) {
    pushUnique({ id: item.id, authType: "api_key", apiKey: item.value });
  }

  // 2. Service Account JSON array pool
  const poolRaw = process.env.GOOGLE_CLOUD_CREDENTIALS_POOL?.trim();
  if (poolRaw) {
    try {
      const jsonStr = poolRaw.startsWith("[")
        ? poolRaw
        : Buffer.from(poolRaw.replace(/\s+/g, ""), "base64").toString("utf-8");
      const parsed = JSON.parse(jsonStr) as Array<{
        id?: string;
        client_email?: string;
        private_key?: string;
      }>;
      if (Array.isArray(parsed)) {
        parsed.forEach((item, idx) => {
          if (item?.client_email && item?.private_key) {
            pushUnique({
              id: item.id?.trim() || `google-${idx + 1}`,
              authType: "service_account",
              client_email: item.client_email.trim(),
              private_key: item.private_key.replace(/\\n/g, "\n"),
            });
          }
        });
      }
    } catch (err) {
      console.error("[google-tts] Invalid GOOGLE_CLOUD_CREDENTIALS_POOL:", err);
    }
  }

  // 3. Numbered Service Accounts (_1 .. _10)
  for (let i = 1; i <= 10; i++) {
    const jsonEnv = process.env[`GOOGLE_APPLICATION_CREDENTIALS_JSON_${i}`]?.trim();
    if (jsonEnv) {
      try {
        pushUnique(parseServiceAccountJson(jsonEnv, `google-${i}`));
      } catch (err) {
        console.error(
          `[google-tts] Invalid GOOGLE_APPLICATION_CREDENTIALS_JSON_${i}:`,
          err
        );
      }
      continue;
    }

    const email = process.env[`GOOGLE_CLOUD_CLIENT_EMAIL_${i}`]?.trim();
    const key = process.env[`GOOGLE_CLOUD_PRIVATE_KEY_${i}`]?.trim();
    if (email && key) {
      pushUnique({
        id: `google-${i}`,
        authType: "service_account",
        client_email: email,
        private_key: key.replace(/\\n/g, "\n"),
      });
    }
  }

  // 4. Legacy single Service Account
  const singleJson = process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON?.trim();
  if (singleJson) {
    try {
      pushUnique(parseServiceAccountJson(singleJson, "google-default"));
    } catch (err) {
      console.error("[google-tts] Invalid GOOGLE_APPLICATION_CREDENTIALS_JSON:", err);
    }
  } else {
    const email = process.env.GOOGLE_CLOUD_CLIENT_EMAIL?.trim();
    const key = process.env.GOOGLE_CLOUD_PRIVATE_KEY?.trim();
    if (email && key) {
      pushUnique({
        id: "google-default",
        authType: "service_account",
        client_email: email,
        private_key: key.replace(/\\n/g, "\n"),
      });
    }
  }

  return accounts;
}

export function getGoogleSkuBucket(voiceId: string): string {
  if (voiceId.includes("-Chirp3-HD-")) return "chirp3_hd";
  if (voiceId.includes("-Neural2-")) return "neural2";
  if (voiceId.includes("-Wavenet-")) return "wavenet";
  if (voiceId.includes("-Standard-")) return "standard";
  return "other";
}

function toBase64Url(input: string | Uint8Array): string {
  const buf =
    typeof input === "string" ? Buffer.from(input, "utf8") : Buffer.from(input);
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
 * Mints and caches a short-lived Google OAuth2 access token per Service Account
 * using Web Crypto RS256 JWT (100% Cloudflare Workers compatible).
 */
async function getGoogleAccessToken(
  creds: Extract<GoogleTTSAccount, { authType: "service_account" }>
): Promise<string> {
  const cached = accessTokenCache.get(creds.client_email);
  if (cached && Date.now() < cached.expiresAtMs - 60_000) {
    return cached.token;
  }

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
    throw new Error(
      `Google OAuth2 token exchange failed for ${creds.id} (${tokenRes.status}): ${errText}`
    );
  }

  const tokenJson = (await tokenRes.json()) as {
    access_token?: string;
    expires_in?: number;
  };

  if (!tokenJson.access_token) {
    throw new Error(
      `Google OAuth2 response did not contain access_token for ${creds.id}.`
    );
  }

  accessTokenCache.set(creds.client_email, {
    token: tokenJson.access_token,
    expiresAtMs: Date.now() + (tokenJson.expires_in ?? 3600) * 1000,
  });

  return tokenJson.access_token;
}

/**
 * Returns auth headers for other Google Cloud REST APIs (e.g. Cloud Translation)
 * using the first configured TTS account. Service accounts mint a
 * `cloud-platform` token; API keys use `X-Goog-Api-Key`.
 * Returns `null` when no Google credentials are configured.
 */
export async function getGoogleCloudAuthHeaders(): Promise<Record<string, string> | null> {
  const account = loadGoogleAccountPool()[0];
  if (!account) return null;
  if (account.authType === "api_key") {
    return { "X-Goog-Api-Key": account.apiKey };
  }
  const token = await getGoogleAccessToken(account);
  return { Authorization: `Bearer ${token}` };
}

export class GoogleCloudTTSProvider implements TTSProvider {
  readonly name = "google" as const;
  readonly tier = "free" as const;
  readonly maxCharacters = FREE_MASSIVE_MAX_CHARS;

  estimateCost(text: string): CostEstimate {
    return estimateGoogleCost(text);
  }

  async synthesize(request: SynthesizeRequest): Promise<SynthesizeResult> {
    const accounts = loadGoogleAccountPool();
    if (accounts.length === 0) {
      throw new Error(
        "Google Cloud TTS credentials are not configured. Set GOOGLE_TTS_API_KEYS (e.g. key1,key2,key3), GOOGLE_TTS_API_KEY, or GOOGLE_APPLICATION_CREDENTIALS_JSON_1/_2/_3."
      );
    }

    const normalizedText = normalizeTTSText(stripInlineAudioTags(request.text));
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

    const skuBucket = getGoogleSkuBucket(request.voiceId);

    const synthesizeChunk = async (
      chunkText: string,
      chunkCharCount: number
    ): Promise<Buffer> => {
      const { result } = await runWithBalancedAccounts({
        provider: "google",
        bucket: skuBucket,
        accounts,
        charCount: chunkCharCount,
        execute: async (account) => {
          const headers: Record<string, string> = {
            "Content-Type": "application/json",
          };

          if (account.authType === "api_key") {
            headers["X-Goog-Api-Key"] = account.apiKey;
          } else {
            const accessToken = await getGoogleAccessToken(account);
            headers.Authorization = `Bearer ${accessToken}`;
          }

          const response = await fetch(
            "https://texttospeech.googleapis.com/v1/text:synthesize",
            {
              method: "POST",
              headers,
              body: JSON.stringify({
                input: { text: chunkText },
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
            const message = `Google Cloud TTS REST error on ${account.id} (${response.status}): ${errBody}`;
            // HTTP 400 input/validation errors (e.g. "sentences that are too long")
            // are not account/quota failures unless the API key itself is invalid.
            if (
              response.status === 400 &&
              !/API_KEY_INVALID|API key not valid/i.test(errBody)
            ) {
              throw new NonRetryableProviderError(message, response.status);
            }
            throw new Error(message);
          }

          const data = (await response.json()) as { audioContent?: string };
          if (!data.audioContent) {
            throw new Error(
              `Google Cloud TTS returned empty audio content on ${account.id}.`
            );
          }

          return Buffer.from(data.audioContent, "base64");
        },
      });
      return result;
    };

    const synthesizeInChunks = async (
      sourceText: string,
      maxChunkBytes?: number
    ): Promise<Buffer> => {
      const chunks = splitTextIntoGoogleChunks(sourceText, {
        isChirp3HD,
        maxChunkBytes,
      });
      const audioParts: Buffer[] = [];
      for (const chunk of chunks) {
        const chunkChars = estimateGoogleCost(chunk).charCount || 1;
        try {
          audioParts.push(await synthesizeChunk(chunk, chunkChars));
        } catch (chunkErr) {
          const chunkMsg =
            chunkErr instanceof Error ? chunkErr.message : String(chunkErr);
          const nextMaxBytes = maxChunkBytes ? Math.floor(maxChunkBytes * 0.6) : 110;
          if (
            isGoogleSentenceTooLongError(chunkMsg) &&
            nextMaxBytes >= 60 &&
            chunk.length > 20
          ) {
            const subChunks = splitTextIntoGoogleChunks(chunk, {
              isChirp3HD,
              maxChunkBytes: nextMaxBytes,
            });
            if (subChunks.length > 1) {
              for (const sub of subChunks) {
                const subChars = estimateGoogleCost(sub).charCount || 1;
                audioParts.push(await synthesizeChunk(sub, subChars));
              }
              continue;
            }
          }
          throw chunkErr;
        }
      }
      return concatMp3Buffers(audioParts);
    };

    const preparedText = prepareGoogleTTSText(normalizedText, { isChirp3HD });
    let audioBuffer: Buffer;
    try {
      audioBuffer = await synthesizeChunk(preparedText, estimate.charCount);
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : String(err);
      if (!isGoogleSentenceTooLongError(errMsg)) {
        throw err;
      }

      console.warn(
        `[google-tts] ${request.voiceId} rejected single-shot text as too long (${estimate.charCount} chars); retrying with chunked synthesis.`
      );
      audioBuffer = await synthesizeInChunks(normalizedText);
    }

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
