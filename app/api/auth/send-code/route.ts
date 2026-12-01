import { createHash, randomInt } from "crypto";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import {
  getUserByEmail,
  isD1Configured,
  OtpCooldownError,
  storeEmailVerificationCode,
} from "@/lib/db/d1";
import {
  isEmailSenderConfigured,
  sendVerificationCodeEmail,
} from "@/lib/email";
import {
  checkRegisterRateLimit,
  getClientIp,
  verifyTurnstileToken,
} from "@/lib/ratelimit";

const sendCodeSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address."),
  turnstileToken: z.string().optional(),
});

const OTP_TTL_MINUTES = 10;

function hashOtpCode(email: string, code: string): string {
  const secret = process.env.AUTH_SESSION_SECRET || "voxora-otp-salt";
  return createHash("sha256")
    .update(`${email.trim().toLowerCase()}:${code.trim()}:${secret}`, "utf8")
    .digest("hex");
}

export async function POST(request: NextRequest) {
  try {
    const body: unknown = await request.json().catch(() => null);
    const parsed = sendCodeSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please enter a valid email address." },
        { status: 400 }
      );
    }

    const email = parsed.data.email.trim().toLowerCase();
    const clientIp = getClientIp(request.headers);

    // 1. Cloudflare Turnstile check prevents OTP bombing
    const turnstile = await verifyTurnstileToken(
      parsed.data.turnstileToken,
      clientIp
    );
    if (!turnstile.success) {
      return NextResponse.json(
        {
          error:
            "Human verification failed. Please complete the Cloudflare Turnstile check first.",
          code: "TURNSTILE_FAILED",
        },
        { status: 403 }
      );
    }

    // 2. Per-IP daily anti-abuse limit
    const regLimit = await checkRegisterRateLimit(clientIp);
    if (!regLimit.allowed) {
      return NextResponse.json(
        {
          error:
            "Too many verification requests from this IP today. Please try again tomorrow.",
          code: "RATE_LIMIT_EXCEEDED",
        },
        { status: 429 }
      );
    }

    if (!(await isD1Configured())) {
      return NextResponse.json(
        { error: "Cloudflare D1 database is not configured." },
        { status: 500 }
      );
    }

    // 3. Reject if email is already registered
    const existing = await getUserByEmail(email);
    if (existing) {
      return NextResponse.json(
        {
          error: "This email is already registered. Please sign in instead.",
          code: "EMAIL_ALREADY_EXISTS",
        },
        { status: 409 }
      );
    }

    const emailConfigured = await isEmailSenderConfigured();
    if (!emailConfigured && process.env.NODE_ENV === "production") {
      return NextResponse.json(
        {
          error:
            "Email verification delivery is not configured yet. Set Cloudflare Email Service (EMAIL binding / CLOUDFLARE_EMAIL_API_TOKEN) or RESEND_API_KEY, or sign in with Google / GitHub.",
          code: "EMAIL_NOT_CONFIGURED",
        },
        { status: 503 }
      );
    }

    // 4. Generate 6-digit OTP and store SHA-256 hash in D1 (enforces 60s cooldown)
    const code = String(randomInt(100000, 1000000));
    const codeHash = hashOtpCode(email, code);
    const expiresAtMs = Date.now() + OTP_TTL_MINUTES * 60 * 1000;

    await storeEmailVerificationCode({
      email,
      codeHash,
      expiresAtMs,
    });

    if (emailConfigured) {
      const { provider } = await sendVerificationCodeEmail({
        to: email,
        code,
        expiresMinutes: OTP_TTL_MINUTES,
      });

      return NextResponse.json({
        sent: true,
        provider,
        expiresInSeconds: OTP_TTL_MINUTES * 60,
        cooldownSeconds: 60,
      });
    }

    // Local development convenience when no email provider is configured
    console.info(`[auth/send-code] DEV OTP for ${email}: ${code}`);
    return NextResponse.json({
      sent: true,
      provider: "dev-console",
      expiresInSeconds: OTP_TTL_MINUTES * 60,
      cooldownSeconds: 60,
    });
  } catch (error) {
    if (error instanceof OtpCooldownError) {
      return NextResponse.json(
        {
          error: error.message,
          code: "OTP_COOLDOWN",
          retryAfter: error.retryAfterSeconds,
        },
        { status: 429 }
      );
    }
    console.error("[auth/send-code] Unhandled error:", error);
    return NextResponse.json(
      { error: "Unable to send verification code. Please try again shortly." },
      { status: 500 }
    );
  }
}
