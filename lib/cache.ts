import { createHash } from "crypto";
import type { TTSProviderName, UserTier } from "@/types/database";
import { getRedis } from "./redis";
import { normalizeTTSText } from "./tts/billing";
import type { SynthesizeExtraParams } from "./tts/types";

const CACHE_KEY_PREFIX = "tts:cache:";

/** 7 days in seconds for Free tier audio cache */
export const FREE_CACHE_TTL_SECONDS = 7 * 24 * 60 * 60;

/** 30 days in seconds for Pro/Paid tier audio cache */
export const PRO_CACHE_TTL_SECONDS = 30 * 24 * 60 * 60;

export interface CacheKeyInput {
  provider: TTSProviderName;
  voiceId: string;
  text: string;
  outputFormat?: string;
  extraParams?: SynthesizeExtraParams;
}

/**
 * Recursively sorts object keys and strips undefined/null/empty values so
 * semantically identical extraParams always hash to the exact same SHA-256 digest.
 */
function canonicalizeExtraParams(
  extraParams?: SynthesizeExtraParams
): string {
  if (!extraParams) return "{}";

  const entries = Object.entries(extraParams)
    .filter(([, value]) => value !== undefined && value !== null && value !== "")
    .sort(([a], [b]) => a.localeCompare(b));

  return JSON.stringify(Object.fromEntries(entries));
}

/**
 * Computes the deterministic SHA-256 hash for a synthesis request:
 * SHA256(provider + voice_id + normalized_text + output_format + extra_params)
 */
export function computeTTSCacheHash(input: CacheKeyInput): {
  hash: string;
  normalizedText: string;
} {
  const normalizedText = normalizeTTSText(input.text);
  const outputFormat = input.outputFormat ?? "mp3";
  const canonicalExtra = canonicalizeExtraParams(input.extraParams);

  const raw = [
    input.provider,
    input.voiceId,
    normalizedText,
    outputFormat,
    canonicalExtra,
  ].join("|");

  const hash = createHash("sha256").update(raw, "utf8").digest("hex");
  return { hash, normalizedText };
}

/**
 * Tier-1 lookup in Upstash Redis (`tts:cache:{hash}`).
 * Returns the cached Cloudflare R2 public CDN URL on hit, or null on miss.
 */
export async function getCachedAudioUrl(hash: string): Promise<string | null> {
  const redis = getRedis();
  if (!redis) {
    return null;
  }

  try {
    const url = await redis.get<string>(`${CACHE_KEY_PREFIX}${hash}`);
    return typeof url === "string" && url.length > 0 ? url : null;
  } catch (error) {
    console.error("[cache] Redis GET failed, continuing as cache miss:", error);
    return null;
  }
}

/**
 * Stores the Cloudflare R2 CDN URL in Upstash Redis with tier-appropriate TTL:
 * - Free tier: 7 days
 * - Pro tier: 30 days
 */
export async function setCachedAudioUrl(
  hash: string,
  audioUrl: string,
  tier: UserTier
): Promise<void> {
  const redis = getRedis();
  if (!redis) {
    return;
  }

  const ttlSeconds =
    tier === "pro" ? PRO_CACHE_TTL_SECONDS : FREE_CACHE_TTL_SECONDS;

  try {
    await redis.set(`${CACHE_KEY_PREFIX}${hash}`, audioUrl, { ex: ttlSeconds });
  } catch (error) {
    console.error("[cache] Redis SET failed:", error);
  }
}
