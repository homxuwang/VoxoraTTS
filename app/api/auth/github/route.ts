import { randomBytes } from "crypto";
import { NextResponse, type NextRequest } from "next/server";

const GITHUB_STATE_COOKIE = "voxora_github_oauth_state";
const GITHUB_NEXT_COOKIE = "voxora_github_oauth_next";

export async function GET(request: NextRequest) {
  const clientId = process.env.GITHUB_OAUTH_CLIENT_ID;
  const appUrl =
    process.env.NEXT_PUBLIC_APP_URL?.replace(/\/+$/, "") ||
    request.nextUrl.origin;

  if (!clientId) {
    return NextResponse.redirect(`${appUrl}/?auth_error=github_oauth_not_configured`);
  }

  const requestedNext = request.nextUrl.searchParams.get("next") ?? "/";
  const safeNext =
    requestedNext.startsWith("/") && !requestedNext.startsWith("//")
      ? requestedNext
      : "/";

  const state = randomBytes(16).toString("hex");
  const redirectUri = `${appUrl}/api/auth/callback/github`;

  const githubUrl = new URL("https://github.com/login/oauth/authorize");
  githubUrl.searchParams.set("client_id", clientId);
  githubUrl.searchParams.set("redirect_uri", redirectUri);
  githubUrl.searchParams.set("scope", "read:user user:email");
  githubUrl.searchParams.set("state", state);

  const response = NextResponse.redirect(githubUrl.toString());
  const cookieOpts = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: 600,
  };

  response.cookies.set(GITHUB_STATE_COOKIE, state, cookieOpts);
  response.cookies.set(GITHUB_NEXT_COOKIE, safeNext, cookieOpts);
  return response;
}
