import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { verifyPassword } from "@/lib/auth/password";
import {
  createSessionToken,
  getSessionCookieOptions,
  SESSION_COOKIE_NAME,
} from "@/lib/auth/session";
import { getUserAuthRecordByEmail, isD1Configured } from "@/lib/db/d1";
import { checkLoginRateLimit, getClientIp } from "@/lib/ratelimit";

const loginSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address."),
  password: z.string().min(1, "Password is required."),
});

export async function POST(request: NextRequest) {
  try {
    const body: unknown = await request.json().catch(() => null);
    const parsed = loginSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please enter a valid email and password." },
        { status: 400 }
      );
    }

    const clientIp = getClientIp(request.headers);
    const limit = await checkLoginRateLimit(clientIp);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "Too many login attempts. Please try again in 15 minutes." },
        { status: 429 }
      );
    }

    if (!(await isD1Configured())) {
      return NextResponse.json(
        { error: "Cloudflare D1 database is not configured." },
        { status: 500 }
      );
    }

    const record = await getUserAuthRecordByEmail(parsed.data.email);
    if (!record || !record.passwordHash) {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    const valid = await verifyPassword(parsed.data.password, record.passwordHash);
    if (!valid) {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    const sessionToken = await createSessionToken(record.profile.id);
    const response = NextResponse.json({ profile: record.profile });
    response.cookies.set(
      SESSION_COOKIE_NAME,
      sessionToken,
      getSessionCookieOptions()
    );
    return response;
  } catch (error) {
    console.error("[auth/login] Unhandled error:", error);
    return NextResponse.json(
      { error: "Unable to sign in right now. Please try again." },
      { status: 500 }
    );
  }
}
