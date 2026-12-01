import { Ratelimit } from "@upstash/ratelimit";
import { randomUUID } from "crypto";
import { getRedis } from "./redis";

// =============================================================================
// 1. Cloudflare Turnstile Verification
// =============================================================================

interface TurnstileVerifyResponse {
  success: boolean;
  "error-codes"?: string[];
  challenge_ts?: string;
  hostname?: string;
}

export interface TurnstileVerificationResult {
  success: boolean;
  errorCodes: string[];
}

export async function verifyTurnstileToken(
  token: string | null | undefined,
  remoteIp?: string
): Promise<TurnstileVerificationResult> {
  const secretKey = process.env.TURNSTILE_SECRET_KEY;

  if (!secretKey) {
    // Allow explicit local development bypass only when not in production
    if (process.env.NODE_ENV !== "production") {
      return { success: true, errorCodes: [] };
    }
    return { success: false, errorCodes: ["missing-secret-key"] };
  }

  if (!token || token.trim().length === 0) {
    return { success: false, errorCodes: ["missing-input-response"] };
  }

  const formData = new URLSearchParams();
  formData.set("secret", secretKey);
  formData.set("response", token);
  if (remoteIp) {
    formData.set("remoteip", remoteIp);
  }

  try {
    const res = await fetch(
      "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: formData.toString(),
      }
    );

    if (!res.ok) {
      return { success: false, errorCodes: [`http-${res.status}`] };
    }

    const data = (await res.json()) as TurnstileVerifyResponse;
    return {
      success: Boolean(data.success),
      errorCodes: data["error-codes"] ?? [],
    };
  } catch (error) {
    console.error("[turnstile] Verification request failed:", error);
    return { success: false, errorCodes: ["network-error"] };
  }
}

// =============================================================================
// 2. Anonymous Rate Limiting (Sliding Window: 3 req/min AND 10 req/day per IP)
// =============================================================================

let minuteLimiter: Ratelimit | null = null;
let dayLimiter: Ratelimit | null = null;

function getAnonymousLimiters(): {
  minute: Ratelimit;
  day: Ratelimit;
} | null {
  const redis = getRedis();
  if (!redis) return null;

  if (!minuteLimiter) {
    minuteLimiter = new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(3, "1 m"),
      prefix: "tts:rl:anon:1m",
      analytics: true,
    });
  }

  if (!dayLimiter) {
    dayLimiter = new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(10, "1 d"),
      prefix: "tts:rl:anon:1d",
      analytics: true,
    });
  }

  return { minute: minuteLimiter, day: dayLimiter };
}

export interface RateLimitCheckResult {
  allowed: boolean;
  reason?: "minute_limit" | "daily_limit";
  remainingMinute: number;
  remainingDay: number;
  resetAt: number;
}

export async function checkAnonymousRateLimit(
  ip: string
): Promise<RateLimitCheckResult> {
  const limiters = getAnonymousLimiters();
  if (!limiters) {
    // Graceful fallback if Upstash is not configured in local dev
    return {
      allowed: true,
      remainingMinute: 3,
      remainingDay: 10,
      resetAt: Date.now() + 60_000,
    };
  }

  const minuteResult = await limiters.minute.limit(ip);
  if (!minuteResult.success) {
    return {
      allowed: false,
      reason: "minute_limit",
      remainingMinute: minuteResult.remaining,
      remainingDay: 0,
      resetAt: minuteResult.reset,
    };
  }

  const dayResult = await limiters.day.limit(ip);
  if (!dayResult.success) {
    return {
      allowed: false,
      reason: "daily_limit",
      remainingMinute: minuteResult.remaining,
      remainingDay: dayResult.remaining,
      resetAt: dayResult.reset,
    };
  }

  return {
    allowed: true,
    remainingMinute: minuteResult.remaining,
    remainingDay: dayResult.remaining,
    resetAt: Math.min(minuteResult.reset, dayResult.reset),
  };
}

// =============================================================================
// 3. BreezeBlue Distributed Concurrency Semaphore (60s Safety TTL)
// =============================================================================

const SEMAPHORE_KEY = "tts:breeze:semaphore";
const SEMAPHORE_LEASE_TTL_MS = 60_000;

/**
 * Atomic Lua script:
 * 1. Prune expired leases (score <= nowMs) for automatic 60s safety release.
 * 2. Check current active concurrency via ZCARD.
 * 3. If below maxConcurrency, register leaseId with score = nowMs + leaseTtlMs
 *    and refresh key expiry. Returns 1 if acquired, 0 if saturated.
 */
const ACQUIRE_SEMAPHORE_LUA = `
local key = KEYS[1]
local now = tonumber(ARGV[1])
local expiresAt = tonumber(ARGV[2])
local maxConcurrency = tonumber(ARGV[3])
local leaseId = ARGV[4]
local keyTtlMs = tonumber(ARGV[5])

redis.call("ZREMRANGEBYSCORE", key, "-inf", now)
local current = redis.call("ZCARD", key)
if current < maxConcurrency then
  redis.call("ZADD", key, expiresAt, leaseId)
  redis.call("PEXPIRE", key, keyTtlMs)
  return 1
end
return 0
`;

export function getBreezeMaxConcurrency(): number {
  const parsed = Number(process.env.BREEZE_MAX_CONCURRENCY ?? "5");
  if (!Number.isFinite(parsed) || parsed < 1) {
    return 5;
  }
  return Math.floor(parsed);
}

export interface SemaphoreLease {
  leaseId: string;
  release: () => Promise<void>;
}

/**
 * Acquires a distributed concurrency slot for BreezeBlue API calls.
 * Waits briefly with jittered polling up to `waitTimeoutMs` if saturated.
 * Every lease auto-expires after 60 seconds so crashed workers never deadlock.
 */
export async function acquireBreezeConcurrencySlot(
  waitTimeoutMs = 8_000
): Promise<SemaphoreLease | null> {
  const redis = getRedis();
  const leaseId = randomUUID();

  if (!redis) {
    // Allow execution in local dev when Redis is unconfigured
    return {
      leaseId,
      release: async () => {},
    };
  }

  const maxConcurrency = getBreezeMaxConcurrency();
  const deadline = Date.now() + waitTimeoutMs;

  while (true) {
    const now = Date.now();
    const expiresAt = now + SEMAPHORE_LEASE_TTL_MS;

    const acquired = await redis.eval<
      [string, string, string, string, string],
      number
    >(
      ACQUIRE_SEMAPHORE_LUA,
      [SEMAPHORE_KEY],
      [
        String(now),
        String(expiresAt),
        String(maxConcurrency),
        leaseId,
        String(SEMAPHORE_LEASE_TTL_MS + 10_000),
      ]
    );

    if (Number(acquired) === 1) {
      let released = false;
      return {
        leaseId,
        release: async () => {
          if (released) return;
          released = true;
          try {
            await redis.zrem(SEMAPHORE_KEY, leaseId);
          } catch (error) {
            console.error("[semaphore] Failed to release BreezeBlue slot:", error);
          }
        },
      };
    }

    if (Date.now() >= deadline) {
      return null;
    }

    const pollDelay = 200 + Math.floor(Math.random() * 200);
    await new Promise((resolve) => setTimeout(resolve, pollDelay));
  }
}

/**
 * Helper to extract client IP cleanly on Vercel / Cloudflare / reverse proxies.
 */
export function getClientIp(headers: Headers): string {
  const cfIp = headers.get("cf-connecting-ip");
  if (cfIp) return cfIp.trim();

  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }

  const realIp = headers.get("x-real-ip");
  if (realIp) return realIp.trim();

  return "127.0.0.1";
}
