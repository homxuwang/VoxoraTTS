import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import type { TTSProviderName } from "@/types/database";

let cachedS3Client: S3Client | null = null;

function getR2Client(): S3Client {
  if (cachedS3Client) {
    return cachedS3Client;
  }

  const accountId = process.env.R2_ACCOUNT_ID;
  const accessKeyId = process.env.R2_ACCESS_KEY_ID;
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;

  if (!accountId || !accessKeyId || !secretAccessKey) {
    throw new Error(
      "Cloudflare R2 credentials are incomplete. Set R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, and R2_SECRET_ACCESS_KEY."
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
 * Content-addressed by hash (`tts/{provider}/{hash}.mp3`) so identical outputs
 * are naturally deduplicated in object storage.
 */
export async function uploadAudioToR2({
  buffer,
  provider,
  hash,
  contentType = "audio/mpeg",
}: UploadAudioOptions): Promise<{ key: string; publicUrl: string }> {
  const bucket = process.env.R2_BUCKET_NAME;
  const publicBase = process.env.R2_PUBLIC_URL;

  if (!bucket || !publicBase) {
    throw new Error(
      "Cloudflare R2 bucket settings are missing. Set R2_BUCKET_NAME and R2_PUBLIC_URL."
    );
  }

  const key = `tts/${provider}/${hash}.mp3`;
  const client = getR2Client();

  await client.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: buffer,
      ContentType: contentType,
      CacheControl: "public, max-age=31536000, immutable",
    })
  );

  const normalizedBase = publicBase.replace(/\/+$/, "");
  return {
    key,
    publicUrl: `${normalizedBase}/${key}`,
  };
}
