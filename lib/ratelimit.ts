import { Ratelimit } from "@upstash/ratelimit";
import { randomUUID } from "crypto";
import { getCloudflareBindings } from "./cloudflare";
import { getRedis } from "./redis";

// =============================================================================
// 1. Cloudflare Turnstile Verification (Mandatory for Free Tier & Registration)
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
// 2. Cloudflare KV + Upstash Redis Rate Limiting (Anti-Abuse for Free & Auth)
// =============================================================================

let anonMinuteLimiter: Ratelimit | null = null;
let anonDayLimiter: Ratelimit | null = null;
let authFreeMinuteLimiter: Ratelimit | null = null;
let authFreeDayLimiter: Ratelimit | null = null;
let registerDayLimiter: Ratelimit | null = null;
let loginWindowLimiter: Ratelimit | null = null;

/**
 * Native Cloudflare KV fixed-window counter fallback when Upstash Redis is not configured.
 * Ensures anti-abuse rate limiting stays enforced on pure Cloudflare Workers + KV deployments.
 */
async function checkKvWindowLimit(params: {
  prefix: string;
  identifier: string;
  limit: number;
  windowSeconds: number;
}): Promise<{ success: boolean; remaining: number; reset: number } | null> {
  const bindings = await getCloudflareBindings();
  const kv = bindings?.TTS_CACHE;
  if (!kv) return null;

  const nowSec = Math.floor(Date.now() / 1000);
  const bucket = Math.floor(nowSec / params.windowSeconds);
  const key = `rl:${params.prefix}:${params.identifier}:${bucket}`;
  const reset = (bucket + 1) * params.windowSeconds * 1000;

  try {
    const raw = await kv.get(key);
    const current = raw ? Number(raw) : 0;
    const safeCurrent = Number.isFinite(current) ? current : 0;

    if (safeCurrent >= params.limit) {
      return { success: false, remaining: 0, reset };
    }

    const next = safeCurrent + 1;
    await kv.put(key, String(next), {
      expirationTtl: Math.max(60, params.windowSeconds + 60),
    });

    return {
      success: true,
      remaining: Math.max(0, params.limit - next),
      reset,
    };
  } catch (error) {
    console.error("[ratelimit] Cloudflare KV limit check failed:", error);
    return null;
  }
}

export interface RateLimitCheckResult {
  allowed: boolean;
  reason?: "minute_limit" | "daily_limit";
  remainingMinute: number;
  remainingDay: number;
  resetAt: number;
}

/**
 * Enforces anti-abuse rate limits on Free Tier (Google Cloud TTS):
 * - Anonymous IP: max 3 req/min and 10 req/day
 * - Signed-in Free account: max 5 req/min and 30 req/day
 * Uses Upstash Redis sliding window when available, or native Cloudflare KV on Workers.
 */
export async function checkFreeTierRateLimit(
  identifier: string,
  isAuthenticated: boolean
): Promise<RateLimitCheckResult> {
  const maxPerMinute = isAuthenticated ? 5 : 3;
  const maxPerDay = isAuthenticated ? 30 : 10;
  const redis = getRedis();

  if (redis) {
    const minuteLimiter = isAuthenticated
      ? (authFreeMinuteLimiter ??= new Ratelimit({
          redis,
          limiter: Ratelimit.slidingWindow(maxPerMinute, "1 m"),
          prefix: "tts:rl:authfree:1m",
          analytics: true,
        }))
      : (anonMinuteLimiter ??= new Ratelimit({
          redis,
          limiter: Ratelimit.slidingWindow(maxPerMinute, "1 m"),
          prefix: "tts:rl:anon:1m",
          analytics: true,
        }));

    const dayLimiter = isAuthenticated
      ? (authFreeDayLimiter ??= new Ratelimit({
          redis,
          limiter: Ratelimit.slidingWindow(maxPerDay, "1 d"),
          prefix: "tts:rl:authfree:1d",
          analytics: true,
        }))
      : (anonDayLimiter ??= new Ratelimit({
          redis,
          limiter: Ratelimit.slidingWindow(maxPerDay, "1 d"),
          prefix: "tts:rl:anon:1d",
          analytics: true,
        }));

    const minuteRes = await minuteLimiter.limit(identifier);
    if (!minuteRes.success) {
      return {
        allowed: false,
        reason: "minute_limit",
        remainingMinute: minuteRes.remaining,
        remainingDay: 0,
        resetAt: minuteRes.reset,
      };
    }

    const dayRes = await dayLimiter.limit(identifier);
    if (!dayRes.success) {
      return {
        allowed: false,
        reason: "daily_limit",
        remainingMinute: minuteRes.remaining,
        remainingDay: dayRes.remaining,
        resetAt: dayRes.reset,
      };
    }

    return {
      allowed: true,
      remainingMinute: minuteRes.remaining,
      remainingDay: dayRes.remaining,
      resetAt: Math.min(minuteRes.reset, dayRes.reset),
    };
  }

  // Native Cloudflare KV rate limiter fallback
  const prefixBase = isAuthenticated ? "authfree" : "anon";
  const kvMin = await checkKvWindowLimit({
    prefix: `${prefixBase}:1m`,
    identifier,
    limit: maxPerMinute,
    windowSeconds: 60,
  });

  if (kvMin && !kvMin.success) {
    return {
      allowed: false,
      reason: "minute_limit",
      remainingMinute: 0,
      remainingDay: 0,
      resetAt: kvMin.reset,
    };
  }

  const kvDay = await checkKvWindowLimit({
    prefix: `${prefixBase}:1d`,
    identifier,
    limit: maxPerDay,
    windowSeconds: 86_400,
  });

  if (kvDay && !kvDay.success) {
    return {
      allowed: false,
      reason: "daily_limit",
      remainingMinute: kvMin?.remaining ?? 0,
      remainingDay: 0,
      resetAt: kvDay.reset,
    };
  }

  return {
    allowed: true,
    remainingMinute: kvMin?.remaining ?? maxPerMinute,
    remainingDay: kvDay?.remaining ?? maxPerDay,
    resetAt: kvMin?.reset ?? Date.now() + 60_000,
  };
}

/** Backwards-compatible alias for anonymous rate limiting */
export async function checkAnonymousRateLimit(
  ip: string
): Promise<RateLimitCheckResult> {
  return checkFreeTierRateLimit(ip, false);
}

/**
 * Fixed-window limiter for the dubbing pilot's public endpoints
 * (lead form submissions and uncached sample synthesis). Fails open when KV is absent.
 */
export async function checkDubbingRateLimit(
  kind: "lead" | "sample",
  ip: string,
  limit: number,
  windowSeconds: number
): Promise<boolean> {
  const res = await checkKvWindowLimit({
    prefix: `dubbing:${kind}`,
    identifier: ip || "unknown",
    limit,
    windowSeconds,
  });
  return res ? res.success : true;
}

/**
 * Limits account registrations per IP (max 3 accounts / day) to prevent
 * automated farming of the 100 free trial credits.
 */
export async function checkRegisterRateLimit(
  ip: string
): Promise<{ allowed: boolean; resetAt: number }> {
  const redis = getRedis();
  if (redis) {
    registerDayLimiter ??= new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(3, "1 d"),
      prefix: "auth:rl:register:1d",
    });
    const res = await registerDayLimiter.limit(ip);
    return { allowed: res.success, resetAt: res.reset };
  }

  const kvRes = await checkKvWindowLimit({
    prefix: "register:1d",
    identifier: ip,
    limit: 3,
    windowSeconds: 86_400,
  });
  if (kvRes) {
    return { allowed: kvRes.success, resetAt: kvRes.reset };
  }

  return { allowed: true, resetAt: Date.now() + 86_400_000 };
}

/**
 * Brute-force protection for email/password login (max 10 attempts / 15 min per IP).
 */
export async function checkLoginRateLimit(
  ip: string
): Promise<{ allowed: boolean; resetAt: number }> {
  const redis = getRedis();
  if (redis) {
    loginWindowLimiter ??= new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(10, "15 m"),
      prefix: "auth:rl:login:15m",
    });
    const res = await loginWindowLimiter.limit(ip);
    return { allowed: res.success, resetAt: res.reset };
  }

  const kvRes = await checkKvWindowLimit({
    prefix: "login:15m",
    identifier: ip,
    limit: 10,
    windowSeconds: 900,
  });
  if (kvRes) {
    return { allowed: kvRes.success, resetAt: kvRes.reset };
  }

  return { allowed: true, resetAt: Date.now() + 900_000 };
}

// =============================================================================
// 3. BreezeBlue Distributed Concurrency Semaphore (60s Safety TTL)
// =============================================================================

const SEMAPHORE_KEY = "tts:breeze:semaphore";
const SEMAPHORE_LEASE_TTL_MS = 60_000;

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

export async function acquireBreezeConcurrencySlot(
  waitTimeoutMs = 8_000
): Promise<SemaphoreLease | null> {
  const redis = getRedis();
  const leaseId = randomUUID();

  if (!redis) {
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
 * Extracts client IP accurately on Cloudflare Workers (`cf-connecting-ip`) or proxies.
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
