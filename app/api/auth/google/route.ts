import { randomBytes } from "crypto";
import { NextResponse, type NextRequest } from "next/server";

const OAUTH_STATE_COOKIE = "voxora_oauth_state";
const OAUTH_NEXT_COOKIE = "voxora_oauth_next";

export async function GET(request: NextRequest) {
  const clientId = process.env.GOOGLE_OAUTH_CLIENT_ID;
  const appUrl =
    process.env.NEXT_PUBLIC_APP_URL?.replace(/\/+$/, "") ||
    request.nextUrl.origin;

  if (!clientId) {
    return NextResponse.redirect(`${appUrl}/?auth_error=oauth_not_configured`);
  }

  const requestedNext = request.nextUrl.searchParams.get("next") ?? "/";
  const safeNext =
    requestedNext.startsWith("/") && !requestedNext.startsWith("//")
      ? requestedNext
      : "/";

  const state = randomBytes(16).toString("hex");
  const redirectUri = `${appUrl}/api/auth/callback/google`;

  const googleUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  googleUrl.searchParams.set("client_id", clientId);
  googleUrl.searchParams.set("redirect_uri", redirectUri);
  googleUrl.searchParams.set("response_type", "code");
  googleUrl.searchParams.set("scope", "openid email profile");
  googleUrl.searchParams.set("state", state);
  googleUrl.searchParams.set("prompt", "select_account");

  const response = NextResponse.redirect(googleUrl.toString());
  const cookieOpts = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: 600,
  };

  response.cookies.set(OAUTH_STATE_COOKIE, state, cookieOpts);
  response.cookies.set(OAUTH_NEXT_COOKIE, safeNext, cookieOpts);
  return response;
}
