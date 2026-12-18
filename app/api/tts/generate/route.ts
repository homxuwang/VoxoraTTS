import { randomUUID } from "crypto";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { notifyApiError } from "@/lib/alerts";
import { getSessionProfile } from "@/lib/auth/session";
import {
  computeTTSCacheHash,
  getCachedAudioUrl,
  setCachedAudioUrl,
} from "@/lib/cache";
import {
  deductCredits,
  insertTTSJob,
  InsufficientCreditsError,
  isD1Configured,
  markTTSJobCompleted,
  markTTSJobFailed,
  refundCredits,
} from "@/lib/db/d1";
import { computeAudioExpiration, uploadAudioToR2 } from "@/lib/r2";
import type { UserTier } from "@/types/database";
import {
  acquireBreezeConcurrencySlot,
  checkFreeTierRateLimit,
  getClientIp,
  verifyTurnstileToken,
  type SemaphoreLease,
} from "@/lib/ratelimit";
import {
  getMaxCharsForVoice,
  getTTSProvider,
  getVoiceById,
  getVoiceFreeChannel,
  isFreeProvider,
  loadOpenSourceNodePool,
  PRO_TIER_MAX_CHARS,
  resolveOpenSourceFallbackVoice,
  type SynthesizeExtraParams,
} from "@/lib/tts";
import {
  checkGoogleFreeQuotaForVoice,
  getGoogleFreeQuotaSnapshot,
  mapVoiceIdToQuotaGroup,
  maybeNotifyGoogleQuotaThresholds,
} from "@/lib/tts/google-quota";

export const maxDuration = 60;

const generateSchema = z.object({
  text: z.string().trim().min(1, "Please enter text to synthesize."),
  voiceId: z.string().min(1, "Voice selection is required."),
  voiceName: z.string().trim().min(1).max(120).optional(),
  provider: z.enum(["google", "opensource", "mimo", "breeze"]),
  turnstileToken: z.string().optional(),
  extraParams: z
    .object({
      speakingRate: z.number().min(0.5).max(2.0).optional(),
      pitch: z.number().min(-10).max(10).optional(),
      volume: z.number().min(0.1).max(2.0).optional(),
      guidanceScale: z.number().min(1).max(10).optional(),
      instructions: z.string().max(500).optional(),
      modelId: z.string().max(64).optional(),
    })
    .optional(),
});

export async function POST(request: NextRequest) {
  try {
    const body: unknown = await request.json().catch(() => null);
    const parsed = generateSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid request parameters.",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const {
      text,
      voiceId,
      voiceName: requestedVoiceName,
      provider: providerName,
      turnstileToken,
      extraParams,
    } = parsed.data;

    const isFree = isFreeProvider(providerName);
    const isPaidProvider = !isFree;

    // 1. Validate voice belongs to the requested provider (or is a valid dynamic BreezeBlue voc_* ID)
    const catalogVoice = getVoiceById(voiceId);
    const isDynamicBreezeVoice =
      !catalogVoice &&
      providerName === "breeze" &&
      /^voc_[a-zA-Z0-9_-]{4,64}$/.test(voiceId);

    if (
      (!catalogVoice && !isDynamicBreezeVoice) ||
      (catalogVoice && catalogVoice.provider !== providerName)
    ) {
      return NextResponse.json(
        { error: "Selected voice is invalid for this model." },
        { status: 400 }
      );
    }

    const voice = catalogVoice ?? {
      id: voiceId,
      name: requestedVoiceName || voiceId,
      provider: "breeze" as const,
      tier: "pro" as const,
      languageCode: "en-US",
    };

    const freeChannel = getVoiceFreeChannel(voice);

    // 2. Resolve authenticated Cloudflare D1 profile (optional for free tier, required for paid)
    const user = await getSessionProfile();
    const clientIp = getClientIp(request.headers);

    // 3. Enforce model-specific auth & anti-abuse gates.
    // Both paid models and Google Cloud TTS require a signed-in account.
    // Browser-local offline models (Kokoro-82M / Supertonic 3) run entirely
    // client-side and do not call this endpoint.
    const requiresAuth = isPaidProvider || providerName === "google";
    if (requiresAuth && !user) {
      return NextResponse.json(
        {
          error: isPaidProvider
            ? "Register or sign in to use Paid models (MiMo-V2.5-TTS / BreezeBlue v2) — includes 100 free trial credits."
            : "Register or sign in for free to use Google Cloud TTS models (0 credits, plus 100 free trial credits). Local offline models do not require an account.",
          code: "AUTH_REQUIRED",
        },
        { status: 401 }
      );
    }

    if (isFree) {
      // Turnstile verification required for ALL free-tier requests (Basic & Massive)
      const turnstile = await verifyTurnstileToken(turnstileToken, clientIp);
      if (!turnstile.success) {
        return NextResponse.json(
          {
            error:
              "Human verification failed. Please complete the Cloudflare Turnstile check and try again.",
            code: "TURNSTILE_FAILED",
            turnstileErrors: turnstile.errorCodes,
          },
          { status: 403 }
        );
      }

      // Anti-abuse rate limit for Free Tier (Upstash Redis or Cloudflare KV):
      // - Anonymous IP: 3/min, 10/day
      // - Signed-in Free account: 5/min, 30/day
      if (user?.tier !== "pro") {
        const rateLimitKey = user ? `user:${user.id}` : `ip:${clientIp}`;
        const rateLimit = await checkFreeTierRateLimit(
          rateLimitKey,
          Boolean(user)
        );
        if (!rateLimit.allowed) {
          const retryAfterSeconds = Math.max(
            1,
            Math.ceil((rateLimit.resetAt - Date.now()) / 1000)
          );
          return NextResponse.json(
            {
              error:
                rateLimit.reason === "daily_limit"
                  ? user
                    ? "Daily free quota reached (30 requests/day). Use your Paid credits or upgrade for higher limits."
                    : "Anonymous daily limit reached (10 requests/day). Register a free account to unlock 30/day + 100 free trial credits."
                  : user
                    ? "Too many requests (max 5/minute). Please wait a moment and try again."
                    : "Too many requests (max 3/minute). Please wait a moment and try again.",
              code: "RATE_LIMIT_EXCEEDED",
              retryAfter: retryAfterSeconds,
            },
            {
              status: 429,
              headers: {
                "Retry-After": String(retryAfterSeconds),
                "X-RateLimit-Remaining-Minute": String(rateLimit.remainingMinute),
                "X-RateLimit-Remaining-Day": String(rateLimit.remainingDay),
              },
            }
          );
        }
      }
    }

    // 4. Normalize text, enforce character ceiling, and compute cost + cache hash
    const ttsProvider = getTTSProvider(providerName);
    const sanitizedExtra: SynthesizeExtraParams | undefined = extraParams
      ? {
          speakingRate: extraParams.speakingRate,
          pitch:
            providerName === "google" && !voiceId.includes("-Chirp3-HD-")
              ? extraParams.pitch
              : undefined,
          volume: providerName === "breeze" ? extraParams.volume : undefined,
          guidanceScale:
            providerName === "breeze" ? extraParams.guidanceScale : undefined,
          instructions: isPaidProvider ? extraParams.instructions : undefined,
          modelId:
            isPaidProvider || providerName === "opensource"
              ? extraParams.modelId
              : undefined,
        }
      : undefined;

    const { hash, normalizedText } = computeTTSCacheHash({
      provider: providerName,
      voiceId,
      text,
      outputFormat: "mp3",
      extraParams: sanitizedExtra,
    });

    const estimate = ttsProvider.estimateCost(normalizedText);
    const maxChars = getMaxCharsForVoice(providerName, voiceId, freeChannel);

    if (estimate.charCount === 0) {
      return NextResponse.json(
        { error: "Input text cannot be empty." },
        { status: 400 }
      );
    }

    if (estimate.charCount > maxChars) {
      return NextResponse.json(
        {
          error: isFree
            ? `This Free channel supports up to ${maxChars.toLocaleString()} characters per request. Switch to Free Massive (800 chars) or a Paid model (up to ${PRO_TIER_MAX_CHARS.toLocaleString()} chars).`
            : `This model supports up to ${maxChars.toLocaleString()} characters per request.`,
          code: "CHARACTER_LIMIT_EXCEEDED",
          charCount: estimate.charCount,
          maxChars,
        },
        { status: 400 }
      );
    }

    const textPreview = normalizedText.slice(0, 240);

    // Retention policy:
    // - Paid users (Pro Monthly subscriber or purchased a credit pack): 30 days (`tts/pro/`)
    // - Free / anonymous users: 1 day (`tts/free/`)
    const isPaidUser = Boolean(
      user && (user.tier === "pro" || Boolean(user.stripe_customer_id))
    );
    const retentionTier: UserTier = isPaidUser ? "pro" : "free";
    const { retentionDays, expiresAt } = computeAudioExpiration(retentionTier);

    // 5. Tier-1 Cache Check (namespaced by retentionTier) BEFORE deducting credits
    const cachedAudioUrl = await getCachedAudioUrl(hash, retentionTier);
    if (cachedAudioUrl) {
      const jobId = randomUUID();
      await insertTTSJob({
        id: jobId,
        userId: user?.id ?? null,
        provider: providerName,
        voiceId,
        voiceName: voice.name,
        textPreview,
        textHash: hash,
        charCount: estimate.charCount,
        creditsCharged: 0,
        audioUrl: cachedAudioUrl,
        cacheHit: true,
        status: "completed",
        expiresAt,
      }).catch((err) => console.error("[tts/generate] D1 job log failed:", err));

      return NextResponse.json({
        jobId,
        audioUrl: cachedAudioUrl,
        provider: providerName,
        voiceId,
        voiceName: voice.name,
        charCount: estimate.charCount,
        billableUnits: estimate.billableUnits,
        creditsCharged: 0,
        cacheHit: true,
        retentionDays,
        expiresAt,
      });
    }

    // 6. Cache Miss: Create pending job record & atomically deduct credits in Cloudflare D1
    const jobId = randomUUID();
    const creditsRequired = isPaidProvider ? estimate.credits : 0;
    let creditsDeducted = false;
    let remainingBalance: number | null = null;

    await insertTTSJob({
      id: jobId,
      userId: user?.id ?? null,
      provider: providerName,
      voiceId,
      voiceName: voice.name,
      textPreview,
      textHash: hash,
      charCount: estimate.charCount,
      creditsCharged: creditsRequired,
      cacheHit: false,
      status: "pending",
      expiresAt,
    }).catch((err) => console.error("[tts/generate] D1 pending insert failed:", err));

    if (isPaidProvider && user && creditsRequired > 0) {
      if (!(await isD1Configured())) {
        return NextResponse.json(
          {
            error: "Cloudflare D1 database is not configured.",
            code: "SERVER_MISCONFIGURED",
          },
          { status: 500 }
        );
      }

      try {
        remainingBalance = await deductCredits(user.id, creditsRequired, jobId);
        creditsDeducted = true;
      } catch (deductError) {
        const errMsg =
          deductError instanceof Error ? deductError.message : String(deductError);
        await markTTSJobFailed(jobId, errMsg).catch(() => {});

        if (deductError instanceof InsufficientCreditsError) {
          return NextResponse.json(
            {
              error: `Insufficient credits. This request requires ${creditsRequired} credits.`,
              code: "INSUFFICIENT_CREDITS",
              creditsRequired,
            },
            { status: 402 }
          );
        }

        console.error("[tts/generate] Credit deduction error:", deductError);
        notifyApiError({
          source: "/api/tts/generate",
          provider: providerName,
          severity: "critical",
          voiceId,
          statusCode: 500,
          error: deductError,
          metadata: { stage: "credit_deduction", jobId },
        });
        return NextResponse.json(
          { error: "Unable to process credit balance. Please try again." },
          { status: 500 }
        );
      }
    }

    const handleFailureWithRefund = async (reason: string) => {
      if (creditsDeducted && user && creditsRequired > 0) {
        try {
          remainingBalance = await refundCredits(user.id, creditsRequired, jobId);
        } catch (refundError) {
          console.error(
            `[tts/generate] CRITICAL: Refund failed for job ${jobId}:`,
            refundError
          );
          notifyApiError({
            source: "/api/tts/generate",
            provider: providerName,
            severity: "critical",
            voiceId,
            statusCode: 500,
            error: refundError,
            metadata: { stage: "credit_refund_failed", jobId, creditsRequired },
          });
        }
      }
      await markTTSJobFailed(jobId, reason).catch(() => {});
    };

    // 7. Acquire BreezeBlue distributed concurrency semaphore (if Pro)
    let lease: SemaphoreLease | null = null;
    if (providerName === "breeze") {
      lease = await acquireBreezeConcurrencySlot();
      if (!lease) {
        await handleFailureWithRefund(
          "BreezeBlue concurrency semaphore saturated"
        );
        notifyApiError({
          source: "/api/tts/generate",
          provider: "breeze",
          severity: "warning",
          voiceId,
          statusCode: 429,
          error: "BreezeBlue concurrency semaphore saturated",
          metadata: { jobId },
        });
        return NextResponse.json(
          {
            error:
              "BreezeBlue expressive engine is experiencing high traffic. Your credits were not charged—please retry in a few seconds.",
            code: "CONCURRENCY_LIMIT",
            remainingBalance,
          },
          { status: 429, headers: { "Retry-After": "5" } }
        );
      }
    }

    // 7.5 Enforce Google monthly free-tier safety cap BEFORE calling Google Cloud API
    //     (Cache hits above already returned with 0 upstream usage!)
    if (providerName === "google") {
      const quotaCheck = await checkGoogleFreeQuotaForVoice(
        voiceId,
        estimate.charCount
      );
      if (!quotaCheck.allowed) {
        await markTTSJobFailed(
          jobId,
          `Monthly free quota exhausted (${quotaCheck.groupStatus.group})`
        ).catch(() => {});

        const hasAlternative = quotaCheck.availableAlternativeGroups.length > 0;
        return NextResponse.json(
          {
            error: hasAlternative
              ? `当月「${quotaCheck.groupStatus.labelZh}」免费额度已用完，请切换其他免费音色通道或使用收费模型（注册即赠 100 体验积分）。`
              : "当月免费语音额度已全部用完（下月 1 日自动重置）。您可以使用注册赠送的 100 试用积分或升级收费模型继续生成。",
            code: "FREE_QUOTA_EXHAUSTED",
            allFreeExhausted: quotaCheck.snapshot.allFreeExhausted,
            exhaustedGroup: quotaCheck.groupStatus.group,
            availableAlternativeGroups: quotaCheck.availableAlternativeGroups,
            resetsAt: quotaCheck.snapshot.resetsAt,
          },
          { status: 429 }
        );
      }
    }

    // 8. Synthesize audio -> Upload to Cloudflare R2 -> Cache URL in Cloudflare KV / Redis
    try {
      let result;
      let effectiveProvider = providerName;
      let fallbackUsed = false;

      try {
        result = await ttsProvider.synthesize({
          text: normalizedText,
          voiceId,
          languageCode: voice.languageCode,
          outputFormat: "mp3",
          idempotencyKey: jobId,
          extraParams: sanitizedExtra,
        });
      } catch (primaryErr) {
        const canFallbackToOpenSource =
          providerName === "google" &&
          freeChannel === "massive" &&
          loadOpenSourceNodePool().length > 0;

        if (!canFallbackToOpenSource) {
          throw primaryErr;
        }

        console.warn(
          "[tts/generate] Google Massive TTS failed; falling back to Open-Source TTS:",
          primaryErr instanceof Error ? primaryErr.message : primaryErr
        );
        const fallbackProvider = getTTSProvider("opensource");
        const fallbackVoiceId = resolveOpenSourceFallbackVoice(voice.languageCode);
        result = await fallbackProvider.synthesize({
          text: normalizedText,
          voiceId: fallbackVoiceId,
          languageCode: voice.languageCode,
          outputFormat: "mp3",
          idempotencyKey: jobId,
          extraParams: sanitizedExtra,
        });
        effectiveProvider = "opensource";
        fallbackUsed = true;
      }

      if (effectiveProvider === "google") {
        const updatedQuota = await getGoogleFreeQuotaSnapshot();
        maybeNotifyGoogleQuotaThresholds(
          updatedQuota,
          mapVoiceIdToQuotaGroup(voiceId)
        );
      }

      const upload = await uploadAudioToR2({
        buffer: result.audioBuffer,
        provider: effectiveProvider,
        hash,
        retentionTier,
        contentType: result.contentType,
      });

      await setCachedAudioUrl(hash, upload.publicUrl, retentionTier);
      await markTTSJobCompleted(jobId, upload.publicUrl, upload.expiresAt).catch(
        () => {}
      );

      return NextResponse.json({
        jobId,
        audioUrl: upload.publicUrl,
        provider: effectiveProvider,
        voiceId: result.voiceId,
        voiceName: fallbackUsed
          ? `${voice.name} (Open-Source Fallback)`
          : voice.name,
        charCount: result.charCount,
        billableUnits: result.billableUnits,
        creditsCharged: creditsRequired,
        remainingBalance,
        cacheHit: false,
        fallbackUsed,
        retentionDays: upload.retentionDays,
        expiresAt: upload.expiresAt,
      });
    } catch (synthesisError) {
      const message =
        synthesisError instanceof Error
          ? synthesisError.message
          : "Upstream TTS synthesis failed.";

      console.error("[tts/generate] Synthesis/Upload error:", synthesisError);
      await handleFailureWithRefund(message);
      notifyApiError({
        source: "/api/tts/generate",
        provider: providerName,
        severity: "error",
        voiceId,
        statusCode: 502,
        error: synthesisError,
        metadata: {
          jobId,
          charCount: estimate.charCount,
          refunded: creditsDeducted,
        },
      });

      return NextResponse.json(
        {
          error: isPaidProvider
            ? "Audio synthesis failed upstream. Any deducted credits have been automatically refunded."
            : "Free tier audio synthesis failed. Please try again shortly.",
          code: "SYNTHESIS_FAILED",
          details: process.env.NODE_ENV !== "production" ? message : undefined,
          refunded: creditsDeducted,
          remainingBalance,
        },
        { status: 502 }
      );
    } finally {
      if (lease) {
        await lease.release();
      }
    }
  } catch (error) {
    console.error("[tts/generate] Unhandled error:", error);
    notifyApiError({
      source: "/api/tts/generate",
      provider: "system",
      severity: "critical",
      statusCode: 500,
      error,
    });
    return NextResponse.json(
      { error: "Unexpected server error while generating audio." },
      { status: 500 }
    );
  }
}
