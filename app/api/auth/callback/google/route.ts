import { NextResponse, type NextRequest } from "next/server";
import {
  createSessionToken,
  getSessionCookieOptions,
  SESSION_COOKIE_NAME,
} from "@/lib/auth/session";
import { upsertGoogleUser } from "@/lib/db/d1";

const OAUTH_STATE_COOKIE = "voxora_oauth_state";
const OAUTH_NEXT_COOKIE = "voxora_oauth_next";

interface GoogleTokenResponse {
  access_token?: string;
  error?: string;
}

interface GoogleUserInfo {
  sub?: string;
  email?: string;
  name?: string;
  picture?: string;
}

export async function GET(request: NextRequest) {
  const appUrl =
    process.env.NEXT_PUBLIC_APP_URL?.replace(/\/+$/, "") ||
    request.nextUrl.origin;

  const code = request.nextUrl.searchParams.get("code");
  const returnedState = request.nextUrl.searchParams.get("state");
  const expectedState = request.cookies.get(OAUTH_STATE_COOKIE)?.value;
  const savedNext = request.cookies.get(OAUTH_NEXT_COOKIE)?.value ?? "/";
  const safeNext =
    savedNext.startsWith("/") && !savedNext.startsWith("//") ? savedNext : "/";

  if (!code || !returnedState || !expectedState || returnedState !== expectedState) {
    return NextResponse.redirect(`${appUrl}/?auth_error=invalid_oauth_state`);
  }

  const clientId = process.env.GOOGLE_OAUTH_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_OAUTH_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    return NextResponse.redirect(`${appUrl}/?auth_error=oauth_not_configured`);
  }

  try {
    const redirectUri = `${appUrl}/api/auth/callback/google`;

    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }).toString(),
    });

    const tokenData = (await tokenRes.json()) as GoogleTokenResponse;
    if (!tokenRes.ok || !tokenData.access_token) {
      console.error("[auth/callback/google] Token exchange failed:", tokenData);
      return NextResponse.redirect(`${appUrl}/?auth_error=token_exchange_failed`);
    }

    const userRes = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });

    const userInfo = (await userRes.json()) as GoogleUserInfo;
    if (!userRes.ok || !userInfo.sub || !userInfo.email) {
      console.error("[auth/callback/google] UserInfo fetch failed:", userInfo);
      return NextResponse.redirect(`${appUrl}/?auth_error=userinfo_failed`);
    }

    // Provision user in Cloudflare D1 (grants 100 Free Starter trial credits on first signup)
    const profile = await upsertGoogleUser({
      googleSub: userInfo.sub,
      email: userInfo.email,
      fullName: userInfo.name ?? null,
      avatarUrl: userInfo.picture ?? null,
    });

    const sessionToken = await createSessionToken(profile.id);
    const response = NextResponse.redirect(`${appUrl}${safeNext}`);

    response.cookies.set(
      SESSION_COOKIE_NAME,
      sessionToken,
      getSessionCookieOptions()
    );
    response.cookies.delete(OAUTH_STATE_COOKIE);
    response.cookies.delete(OAUTH_NEXT_COOKIE);

    return response;
  } catch (error) {
    console.error("[auth/callback/google] Unhandled error:", error);
    return NextResponse.redirect(`${appUrl}/?auth_error=oauth_callback_failed`);
  }
}
