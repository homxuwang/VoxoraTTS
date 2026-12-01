import { randomUUID } from "crypto";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import {
  computeTTSCacheHash,
  getCachedAudioUrl,
  setCachedAudioUrl,
} from "@/lib/cache";
import { uploadAudioToR2 } from "@/lib/r2";
import {
  acquireBreezeConcurrencySlot,
  checkAnonymousRateLimit,
  getClientIp,
  verifyTurnstileToken,
  type SemaphoreLease,
} from "@/lib/ratelimit";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  FREE_TIER_MAX_CHARS,
  getTTSProvider,
  getVoiceById,
  PRO_TIER_MAX_CHARS,
  type SynthesizeExtraParams,
} from "@/lib/tts";

export const runtime = "nodejs";
export const maxDuration = 60;

const generateSchema = z.object({
  text: z.string().trim().min(1, "Please enter text to synthesize."),
  voiceId: z.string().min(1, "Voice selection is required."),
  provider: z.enum(["google", "breeze"]),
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

    const { text, voiceId, provider: providerName, turnstileToken, extraParams } =
      parsed.data;

    // 1. Validate voice belongs to the requested provider
    const voice = getVoiceById(voiceId);
    if (!voice || voice.provider !== providerName) {
      return NextResponse.json(
        { error: "Selected voice is invalid for this engine." },
        { status: 400 }
      );
    }

    // 2. Resolve authenticated user (optional for free tier, required for pro)
    const supabase = await createSupabaseServerClient();
    const user = supabase
      ? (await supabase.auth.getUser()).data.user
      : null;

    const clientIp = getClientIp(request.headers);

    // 3. Enforce engine-specific anti-abuse & auth gates
    if (providerName === "google") {
      // Turnstile verification required for ALL free-tier requests
      const turnstile = await verifyTurnstileToken(turnstileToken, clientIp);
      if (!turnstile.success) {
        return NextResponse.json(
          {
            error: "Human verification failed. Please complete the Turnstile check and try again.",
            code: "TURNSTILE_FAILED",
            turnstileErrors: turnstile.errorCodes,
          },
          { status: 403 }
        );
      }

      // Sliding-window rate limit for anonymous traffic (3/min, 10/day per IP)
      if (!user) {
        const rateLimit = await checkAnonymousRateLimit(clientIp);
        if (!rateLimit.allowed) {
          const retryAfterSeconds = Math.max(
            1,
            Math.ceil((rateLimit.resetAt - Date.now()) / 1000)
          );
          return NextResponse.json(
            {
              error:
                rateLimit.reason === "daily_limit"
                  ? "Anonymous daily limit reached (10 requests/day). Sign in for 100 free Pro trial credits."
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
    } else {
      // Pro tier (BreezeBlue) requires an authenticated account
      if (!user) {
        return NextResponse.json(
          {
            error: "Sign in with Google to use BreezeBlue Pro voices (includes 100 free trial credits).",
            code: "AUTH_REQUIRED",
          },
          { status: 401 }
        );
      }
    }

    // 4. Normalize text, enforce character ceiling, and compute cost + cache hash
    const ttsProvider = getTTSProvider(providerName);
    const sanitizedExtra: SynthesizeExtraParams | undefined = extraParams
      ? {
          speakingRate: extraParams.speakingRate,
          pitch: providerName === "google" ? extraParams.pitch : undefined,
          volume: providerName === "breeze" ? extraParams.volume : undefined,
          guidanceScale:
            providerName === "breeze" ? extraParams.guidanceScale : undefined,
          instructions:
            providerName === "breeze" ? extraParams.instructions : undefined,
          modelId: providerName === "breeze" ? extraParams.modelId : undefined,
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
    const maxChars =
      providerName === "google" ? FREE_TIER_MAX_CHARS : PRO_TIER_MAX_CHARS;

    if (estimate.charCount === 0) {
      return NextResponse.json(
        { error: "Input text cannot be empty." },
        { status: 400 }
      );
    }

    if (estimate.charCount > maxChars) {
      return NextResponse.json(
        {
          error:
            providerName === "google"
              ? `Free tier supports up to ${FREE_TIER_MAX_CHARS} characters per request. Upgrade to Pro for up to ${PRO_TIER_MAX_CHARS.toLocaleString()} characters.`
              : `Pro tier supports up to ${PRO_TIER_MAX_CHARS.toLocaleString()} characters per request.`,
          code: "CHARACTER_LIMIT_EXCEEDED",
          charCount: estimate.charCount,
          maxChars,
        },
        { status: 400 }
      );
    }

    const admin = getSupabaseAdminClient();
    const textPreview = normalizedText.slice(0, 240);

    // 5. Tier-1 Cache Check (Upstash Redis -> R2 CDN URL) BEFORE deducting credits
    const cachedAudioUrl = await getCachedAudioUrl(hash);
    if (cachedAudioUrl) {
      let jobId: string = randomUUID();
      if (admin) {
        const { data: insertedJob } = await admin
          .from("tts_jobs")
          .insert({
            id: jobId,
            user_id: user?.id ?? null,
            provider: providerName,
            voice_id: voiceId,
            voice_name: voice.name,
            text_preview: textPreview,
            text_hash: hash,
            char_count: estimate.charCount,
            credits_charged: 0,
            audio_url: cachedAudioUrl,
            cache_hit: true,
            status: "completed",
          })
          .select("id")
          .single();
        if (insertedJob?.id) {
          jobId = insertedJob.id as string;
        }
      }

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
      });
    }

    // 6. Cache Miss: Create pending job record & atomically deduct Pro credits
    const jobId = randomUUID();
    const creditsRequired = providerName === "breeze" ? estimate.credits : 0;
    let creditsDeducted = false;
    let remainingBalance: number | null = null;

    if (admin) {
      const { error: insertError } = await admin.from("tts_jobs").insert({
        id: jobId,
        user_id: user?.id ?? null,
        provider: providerName,
        voice_id: voiceId,
        voice_name: voice.name,
        text_preview: textPreview,
        text_hash: hash,
        char_count: estimate.charCount,
        credits_charged: creditsRequired,
        cache_hit: false,
        status: "pending",
      });

      if (insertError) {
        console.error("[tts/generate] Failed to insert pending job:", insertError);
      }
    }

    if (providerName === "breeze" && user && creditsRequired > 0) {
      if (!admin) {
        return NextResponse.json(
          {
            error: "Billing database is not configured (SUPABASE_SERVICE_ROLE_KEY missing).",
            code: "SERVER_MISCONFIGURED",
          },
          { status: 500 }
        );
      }

      const { data: newBalance, error: deductError } = await admin.rpc(
        "deduct_credits",
        {
          p_user_id: user.id,
          p_amount: creditsRequired,
          p_job_id: jobId,
        }
      );

      if (deductError) {
        const isInsufficient =
          deductError.code === "P0001" ||
          deductError.message.includes("INSUFFICIENT_CREDITS");

        await admin
          .from("tts_jobs")
          .update({
            status: "failed",
            credits_charged: 0,
            error_message: deductError.message,
          })
          .eq("id", jobId);

        if (isInsufficient) {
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
        return NextResponse.json(
          { error: "Unable to process credit balance. Please try again." },
          { status: 500 }
        );
      }

      creditsDeducted = true;
      remainingBalance = typeof newBalance === "number" ? newBalance : null;
    }

    // Helper for atomic credit refund if synthesis or storage fails
    const handleFailureWithRefund = async (reason: string) => {
      if (admin && creditsDeducted && user && creditsRequired > 0) {
        const { data: refundedBalance, error: refundError } = await admin.rpc(
          "refund_credits",
          {
            p_user_id: user.id,
            p_amount: creditsRequired,
            p_job_id: jobId,
          }
        );
        if (refundError) {
          console.error(
            `[tts/generate] CRITICAL: Refund failed for job ${jobId}:`,
            refundError
          );
        } else if (typeof refundedBalance === "number") {
          remainingBalance = refundedBalance;
        }
      }

      if (admin) {
        await admin
          .from("tts_jobs")
          .update({
            status: "failed",
            credits_charged: 0,
            error_message: reason.slice(0, 500),
          })
          .eq("id", jobId);
      }
    };

    // 7. Acquire BreezeBlue distributed concurrency semaphore (if Pro)
    let lease: SemaphoreLease | null = null;
    if (providerName === "breeze") {
      lease = await acquireBreezeConcurrencySlot();
      if (!lease) {
        await handleFailureWithRefund(
          "BreezeBlue concurrency semaphore saturated"
        );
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

    // 8. Synthesize audio -> Upload to Cloudflare R2 -> Cache URL in Upstash Redis
    try {
      const result = await ttsProvider.synthesize({
        text: normalizedText,
        voiceId,
        languageCode: voice.languageCode,
        outputFormat: "mp3",
        idempotencyKey: jobId,
        extraParams: sanitizedExtra,
      });

      const { publicUrl } = await uploadAudioToR2({
        buffer: result.audioBuffer,
        provider: providerName,
        hash,
        contentType: result.contentType,
      });

      await setCachedAudioUrl(hash, publicUrl, voice.tier);

      if (admin) {
        await admin
          .from("tts_jobs")
          .update({
            status: "completed",
            audio_url: publicUrl,
          })
          .eq("id", jobId);
      }

      return NextResponse.json({
        jobId,
        audioUrl: publicUrl,
        provider: providerName,
        voiceId,
        voiceName: voice.name,
        charCount: result.charCount,
        billableUnits: result.billableUnits,
        creditsCharged: creditsRequired,
        remainingBalance,
        cacheHit: false,
      });
    } catch (synthesisError) {
      const message =
        synthesisError instanceof Error
          ? synthesisError.message
          : "Upstream TTS synthesis failed.";

      console.error("[tts/generate] Synthesis/Upload error:", synthesisError);
      await handleFailureWithRefund(message);

      return NextResponse.json(
        {
          error:
            providerName === "breeze"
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
    return NextResponse.json(
      { error: "Unexpected server error while generating audio." },
      { status: 500 }
    );
  }
}
