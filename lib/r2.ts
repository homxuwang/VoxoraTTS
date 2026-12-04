import { GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getCloudflareBindings } from "@/lib/cloudflare";
import type { TTSProviderName, UserTier } from "@/types/database";

/** R2 audio retention windows (enforced via Cloudflare R2 Bucket Lifecycle Rules) */
export const FREE_RETENTION_DAYS = 1;
export const PRO_RETENTION_DAYS = 30;

export const FREE_R2_PREFIX = "tts/free";
export const PRO_R2_PREFIX = "tts/pro";
export const PREVIEW_R2_PREFIX = "tts/previews/v1";

let cachedS3Client: S3Client | null = null;

function getR2S3Client(): S3Client {
  if (cachedS3Client) {
    return cachedS3Client;
  }

  const accountId = process.env.R2_ACCOUNT_ID || process.env.CLOUDFLARE_ACCOUNT_ID;
  const accessKeyId = process.env.R2_ACCESS_KEY_ID;
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;

  if (!accountId || !accessKeyId || !secretAccessKey) {
    throw new Error(
      "Cloudflare R2 credentials are incomplete. Bind `AUDIO_BUCKET` in wrangler.jsonc or set R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, and R2_SECRET_ACCESS_KEY."
    );
  }

  cachedS3Client = new S3Client({
    region: "auto",
    endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId,
      secretAccessKey,
    },
  });

  return cachedS3Client;
}

export function getRetentionDays(retentionTier: UserTier): number {
  return retentionTier === "pro" ? PRO_RETENTION_DAYS : FREE_RETENTION_DAYS;
}

export function computeAudioExpiration(
  retentionTier: UserTier,
  fromDate = new Date()
): { retentionDays: number; expiresAt: string } {
  const retentionDays = getRetentionDays(retentionTier);
  const expiresMs = fromDate.getTime() + retentionDays * 24 * 60 * 60 * 1000;
  return {
    retentionDays,
    expiresAt: new Date(expiresMs).toISOString(),
  };
}

export interface UploadAudioOptions {
  buffer: Buffer;
  provider: TTSProviderName;
  hash: string;
  retentionTier: UserTier;
  contentType?: string;
}

/**
 * Uploads synthesized MP3 audio to Cloudflare R2 under tier-specific lifecycle prefixes:
 * - Free users: `tts/free/{provider}/{hash}.mp3` (auto-deleted by R2 lifecycle after 1 day)
 * - Paid users: `tts/pro/{provider}/{hash}.mp3`  (auto-deleted by R2 lifecycle after 30 days)
 *
 * Uses the native zero-egress `AUDIO_BUCKET` binding on Cloudflare Workers, with
 * S3-compatible `@aws-sdk/client-s3` fallback for local `next dev`.
 */
export async function uploadAudioToR2({
  buffer,
  provider,
  hash,
  retentionTier,
  contentType = "audio/mpeg",
}: UploadAudioOptions): Promise<{
  key: string;
  publicUrl: string;
  retentionDays: number;
  expiresAt: string;
}> {
  const publicBase = process.env.R2_PUBLIC_URL;
  if (!publicBase) {
    throw new Error(
      "R2_PUBLIC_URL is missing. Set your R2 public custom domain or r2.dev URL."
    );
  }

  const prefix = retentionTier === "pro" ? PRO_R2_PREFIX : FREE_R2_PREFIX;
  const key = `${prefix}/${provider}/${hash}.mp3`;
  const normalizedBase = publicBase.replace(/\/+$/, "");

  const { retentionDays, expiresAt } = computeAudioExpiration(retentionTier);
  const maxAgeSeconds = retentionDays * 24 * 60 * 60;
  const cacheControl = `public, max-age=${maxAgeSeconds}`;

  // 1. Prefer native Cloudflare Workers R2 binding when available
  const bindings = await getCloudflareBindings();
  if (bindings?.AUDIO_BUCKET) {
    await bindings.AUDIO_BUCKET.put(key, buffer, {
      httpMetadata: {
        contentType,
        cacheControl,
      },
      customMetadata: {
        retentionTier,
        retentionDays: String(retentionDays),
        expiresAt,
      },
    });
    return {
      key,
      publicUrl: `${normalizedBase}/${key}`,
      retentionDays,
      expiresAt,
    };
  }

  // 2. S3 API fallback for local Node.js development
  const bucket = process.env.R2_BUCKET_NAME;
  if (!bucket) {
    throw new Error("R2_BUCKET_NAME is missing for S3 fallback upload.");
  }

  const client = getR2S3Client();
  await client.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: buffer,
      ContentType: contentType,
      CacheControl: cacheControl,
      Metadata: {
        retentiontier: retentionTier,
        retentiondays: String(retentionDays),
        expiresat: expiresAt,
      },
    })
  );

  return {
    key,
    publicUrl: `${normalizedBase}/${key}`,
    retentionDays,
    expiresAt,
  };
}

/**
 * Fetches a permanently cached voice preview sample from Cloudflare R2 (`tts/previews/v1/`).
 * Returns `null` if not yet generated.
 */
export async function getVoicePreviewFromR2(
  previewKey: string
): Promise<{ body: ArrayBuffer; contentType: string } | null> {
  const key = `${PREVIEW_R2_PREFIX}/${previewKey}.mp3`;
  const bindings = await getCloudflareBindings();

  if (bindings?.AUDIO_BUCKET) {
    const obj = await bindings.AUDIO_BUCKET.get(key);
    if (!obj) return null;
    return {
      body: await obj.arrayBuffer(),
      contentType: obj.httpMetadata?.contentType || "audio/mpeg",
    };
  }

  const bucket = process.env.R2_BUCKET_NAME;
  if (!bucket || !process.env.R2_ACCESS_KEY_ID || !process.env.R2_SECRET_ACCESS_KEY) {
    return null;
  }

  try {
    const client = getR2S3Client();
    const res = await client.send(
      new GetObjectCommand({ Bucket: bucket, Key: key })
    );
    const bytes = await res.Body?.transformToByteArray();
    if (!bytes) return null;
    return {
      body: bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer,
      contentType: res.ContentType || "audio/mpeg",
    };
  } catch {
    return null;
  }
}

/**
 * Stores a permanently cached voice preview sample in Cloudflare R2 under `tts/previews/v1/`
 * (unaffected by the 1-day `tts/free/` and 30-day `tts/pro/` lifecycle expiry rules).
 */
export async function saveVoicePreviewToR2(
  previewKey: string,
  buffer: Buffer,
  contentType = "audio/mpeg"
): Promise<void> {
  const key = `${PREVIEW_R2_PREFIX}/${previewKey}.mp3`;
  const cacheControl = "public, max-age=31536000, immutable";
  const bindings = await getCloudflareBindings();

  if (bindings?.AUDIO_BUCKET) {
    await bindings.AUDIO_BUCKET.put(key, buffer, {
      httpMetadata: {
        contentType,
        cacheControl,
      },
      customMetadata: {
        kind: "voice-preview",
      },
    });
    return;
  }

  const bucket = process.env.R2_BUCKET_NAME;
  if (!bucket || !process.env.R2_ACCESS_KEY_ID || !process.env.R2_SECRET_ACCESS_KEY) {
    return;
  }

  const client = getR2S3Client();
  await client.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: buffer,
      ContentType: contentType,
      CacheControl: cacheControl,
    })
  );
}

const SAFE_AUDIO_KEY_PATTERN =
  /^tts\/(?:free|pro)\/[a-z0-9_-]+\/[a-zA-Z0-9._-]+\.(?:mp3|wav)$/i;

/**
 * Validates and extracts a synthesized audio R2 object key (`tts/free/...` or `tts/pro/...`)
 * from either a raw key or a public R2 URL matching `R2_PUBLIC_URL`.
 * Prevents SSRF and path traversal.
 */
export function extractAudioR2KeyFromUrl(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed || trimmed.includes("..")) return null;

  // Allow direct key input
  if (SAFE_AUDIO_KEY_PATTERN.test(trimmed)) {
    return trimmed;
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return null;
  }

  const publicBase = process.env.R2_PUBLIC_URL?.trim();
  if (publicBase) {
    try {
      const expectedOrigin = new URL(publicBase).origin;
      const isR2Dev = parsed.hostname.endsWith(".r2.dev");
      if (parsed.origin !== expectedOrigin && !isR2Dev) {
        return null;
      }
    } catch {
      return null;
    }
  }

  const key = parsed.pathname.replace(/^\/+/, "");
  if (!SAFE_AUDIO_KEY_PATTERN.test(key)) {
    return null;
  }
  return key;
}

/**
 * Reads a synthesized audio file (`tts/free/...` or `tts/pro/...`) from Cloudflare R2.
 * Uses native zero-egress `AUDIO_BUCKET` binding on Workers, with S3 fallback for local dev.
 */
export async function getAudioFromR2(
  key: string
): Promise<{ body: ArrayBuffer; contentType: string } | null> {
  if (!SAFE_AUDIO_KEY_PATTERN.test(key) || key.includes("..")) {
    return null;
  }

  const bindings = await getCloudflareBindings();
  if (bindings?.AUDIO_BUCKET) {
    const obj = await bindings.AUDIO_BUCKET.get(key);
    if (!obj) return null;
    return {
      body: await obj.arrayBuffer(),
      contentType: obj.httpMetadata?.contentType || "audio/mpeg",
    };
  }

  const bucket = process.env.R2_BUCKET_NAME;
  if (!bucket || !process.env.R2_ACCESS_KEY_ID || !process.env.R2_SECRET_ACCESS_KEY) {
    return null;
  }

  try {
    const client = getR2S3Client();
    const res = await client.send(
      new GetObjectCommand({ Bucket: bucket, Key: key })
    );
    const bytes = await res.Body?.transformToByteArray();
    if (!bytes) return null;
    return {
      body: bytes.buffer.slice(
        bytes.byteOffset,
        bytes.byteOffset + bytes.byteLength
      ) as ArrayBuffer,
      contentType: res.ContentType || "audio/mpeg",
    };
  } catch {
    return null;
  }
}
