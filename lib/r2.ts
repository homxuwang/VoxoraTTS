import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getCloudflareBindings } from "@/lib/cloudflare";
import type { TTSProviderName } from "@/types/database";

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

export interface UploadAudioOptions {
  buffer: Buffer;
  provider: TTSProviderName;
  hash: string;
  contentType?: string;
}

/**
 * Uploads synthesized MP3 audio to Cloudflare R2 and returns the public CDN URL.
 * - On Cloudflare Workers: uses the native zero-egress `AUDIO_BUCKET` R2 binding directly.
 * - Outside Workers (local `next dev`): falls back to S3-compatible `@aws-sdk/client-s3`.
 */
export async function uploadAudioToR2({
  buffer,
  provider,
  hash,
  contentType = "audio/mpeg",
}: UploadAudioOptions): Promise<{ key: string; publicUrl: string }> {
  const publicBase = process.env.R2_PUBLIC_URL;
  if (!publicBase) {
    throw new Error("R2_PUBLIC_URL is missing. Set your R2 public custom domain or r2.dev URL.");
  }

  const key = `tts/${provider}/${hash}.mp3`;
  const normalizedBase = publicBase.replace(/\/+$/, "");

  // 1. Prefer native Cloudflare Workers R2 binding when available
  const bindings = await getCloudflareBindings();
  if (bindings?.AUDIO_BUCKET) {
    await bindings.AUDIO_BUCKET.put(key, buffer, {
      httpMetadata: {
        contentType,
        cacheControl: "public, max-age=31536000, immutable",
      },
    });
    return {
      key,
      publicUrl: `${normalizedBase}/${key}`,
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
      CacheControl: "public, max-age=31536000, immutable",
    })
  );

  return {
    key,
    publicUrl: `${normalizedBase}/${key}`,
  };
}
