import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { hashPassword } from "@/lib/auth/password";
import {
  createSessionToken,
  getSessionCookieOptions,
  SESSION_COOKIE_NAME,
} from "@/lib/auth/session";
import {
  EmailAlreadyExistsError,
  isD1Configured,
  registerEmailUser,
} from "@/lib/db/d1";
import {
  checkRegisterRateLimit,
  getClientIp,
  verifyTurnstileToken,
} from "@/lib/ratelimit";

const registerSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address."),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters long.")
    .max(128, "Password is too long."),
  fullName: z.string().trim().max(64).optional(),
  turnstileToken: z.string().optional(),
});

export async function POST(request: NextRequest) {
  try {
    const body: unknown = await request.json().catch(() => null);
    const parsed = registerSchema.safeParse(body);

    if (!parsed.success) {
      const firstError =
        Object.values(parsed.error.flatten().fieldErrors).flat()[0] ||
        "Invalid registration details.";
      return NextResponse.json({ error: firstError }, { status: 400 });
    }

    const clientIp = getClientIp(request.headers);

    // 1. Mandatory Cloudflare Turnstile check to stop bot credit farming
    const turnstile = await verifyTurnstileToken(
      parsed.data.turnstileToken,
      clientIp
    );
    if (!turnstile.success) {
      return NextResponse.json(
        {
          error: "Human verification failed. Please complete the Cloudflare Turnstile check.",
          code: "TURNSTILE_FAILED",
        },
        { status: 403 }
      );
    }

    // 2. Per-IP daily signup limit (max 3 accounts/day)
    const regLimit = await checkRegisterRateLimit(clientIp);
    if (!regLimit.allowed) {
      return NextResponse.json(
        {
          error: "Too many accounts created from this IP today. Please try again tomorrow.",
          code: "REGISTER_RATE_LIMIT",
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

    const passwordHash = await hashPassword(parsed.data.password);
    const profile = await registerEmailUser({
      email: parsed.data.email,
      passwordHash,
      fullName: parsed.data.fullName,
    });

    const sessionToken = await createSessionToken(profile.id);
    const response = NextResponse.json({ profile }, { status: 201 });
    response.cookies.set(
      SESSION_COOKIE_NAME,
      sessionToken,
      getSessionCookieOptions()
    );
    return response;
  } catch (error) {
    if (error instanceof EmailAlreadyExistsError) {
      return NextResponse.json(
        { error: "This email is already registered. Please sign in instead." },
        { status: 409 }
      );
    }
    console.error("[auth/register] Unhandled error:", error);
    return NextResponse.json(
      { error: "Unable to complete registration. Please try again." },
      { status: 500 }
    );
  }
}
