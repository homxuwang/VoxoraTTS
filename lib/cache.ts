import { createHash } from "crypto";
import { getCloudflareBindings } from "@/lib/cloudflare";
import type { TTSProviderName, UserTier } from "@/types/database";
import { getRedis } from "./redis";
import { normalizeTTSText } from "./tts/billing";
import type { SynthesizeExtraParams } from "./tts/types";

const CACHE_KEY_PREFIX = "tts:cache:";

/** 1 day (24 hours) in seconds for Free users — matches R2 `tts/free/` lifecycle */
export const FREE_CACHE_TTL_SECONDS = 1 * 24 * 60 * 60;

/** 30 days (1 month) in seconds for Paid users — matches R2 `tts/pro/` lifecycle */
export const PRO_CACHE_TTL_SECONDS = 30 * 24 * 60 * 60;

export interface CacheKeyInput {
  provider: TTSProviderName;
  voiceId: string;
  text: string;
  outputFormat?: string;
  extraParams?: SynthesizeExtraParams;
}

function canonicalizeExtraParams(
  extraParams?: SynthesizeExtraParams
): string {
  if (!extraParams) return "{}";

  const entries = Object.entries(extraParams)
    .filter(([, value]) => value !== undefined && value !== null && value !== "")
    .sort(([a], [b]) => a.localeCompare(b));

  return JSON.stringify(Object.fromEntries(entries));
}

function buildCacheKey(hash: string, retentionTier: UserTier): string {
  return `${CACHE_KEY_PREFIX}${retentionTier}:${hash}`;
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
 * Tier-1 lookup in Cloudflare KV (`TTS_CACHE` binding) and/or Upstash Redis.
 * Namespaced by retention tier (`free` 1-day vs `pro` 30-day) so Paid users never
 * receive a Free-tier R2 URL that expires in 24 hours.
 */
export async function getCachedAudioUrl(
  hash: string,
  retentionTier: UserTier = "free"
): Promise<string | null> {
  const cacheKey = buildCacheKey(hash, retentionTier);

  // 1. Check native Cloudflare KV edge cache first (zero external network hop)
  const bindings = await getCloudflareBindings();
  if (bindings?.TTS_CACHE) {
    try {
      const kvHit = await bindings.TTS_CACHE.get(cacheKey);
      if (kvHit && kvHit.length > 0) {
        return kvHit;
      }
    } catch (error) {
      console.error("[cache] Cloudflare KV GET failed:", error);
    }
  }

  // 2. Check Upstash Redis if configured
  const redis = getRedis();
  if (!redis) {
    return null;
  }

  try {
    const url = await redis.get<string>(cacheKey);
    return typeof url === "string" && url.length > 0 ? url : null;
  } catch (error) {
    console.error("[cache] Redis GET failed, continuing as cache miss:", error);
    return null;
  }
}

/**
 * Stores the Cloudflare R2 CDN URL in Cloudflare KV and/or Upstash Redis
 * with tier-matched TTL (1 day free / 30 days paid).
 */
export async function setCachedAudioUrl(
  hash: string,
  audioUrl: string,
  retentionTier: UserTier
): Promise<void> {
  const cacheKey = buildCacheKey(hash, retentionTier);
  const ttlSeconds =
    retentionTier === "pro" ? PRO_CACHE_TTL_SECONDS : FREE_CACHE_TTL_SECONDS;

  const tasks: Promise<unknown>[] = [];

  const bindings = await getCloudflareBindings();
  if (bindings?.TTS_CACHE) {
    tasks.push(
      bindings.TTS_CACHE.put(cacheKey, audioUrl, {
        expirationTtl: ttlSeconds,
      }).catch((error) => {
        console.error("[cache] Cloudflare KV PUT failed:", error);
      })
    );
  }

  const redis = getRedis();
  if (redis) {
    tasks.push(
      redis.set(cacheKey, audioUrl, { ex: ttlSeconds }).catch((error) => {
        console.error("[cache] Redis SET failed:", error);
      })
    );
  }

  await Promise.all(tasks);
}
