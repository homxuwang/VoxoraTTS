import { Redis } from "@upstash/redis";

let cachedRedis: Redis | null = null;

/**
 * Returns a shared Upstash Redis client when configured.
 * Returns null if UPSTASH_REDIS_REST_URL / TOKEN are absent so local builds
 * and unconfigured previews fail gracefully rather than crashing at import time.
 */
export function getRedis(): Redis | null {
  if (cachedRedis) {
    return cachedRedis;
  }

  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;

  if (!url || !token) {
    return null;
  }

  cachedRedis = new Redis({ url, token });
  return cachedRedis;
}

export function requireRedis(): Redis {
  const redis = getRedis();
  if (!redis) {
    throw new Error(
      "Upstash Redis is not configured. Set UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN."
    );
  }
  return redis;
}
