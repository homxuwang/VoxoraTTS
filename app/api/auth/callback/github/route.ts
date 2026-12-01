import { NextResponse, type NextRequest } from "next/server";
import {
  createSessionToken,
  getSessionCookieOptions,
  SESSION_COOKIE_NAME,
} from "@/lib/auth/session";
import { upsertGitHubUser } from "@/lib/db/d1";

const GITHUB_STATE_COOKIE = "voxora_github_oauth_state";
const GITHUB_NEXT_COOKIE = "voxora_github_oauth_next";

interface GitHubTokenResponse {
  access_token?: string;
  error?: string;
}

interface GitHubUser {
  id?: number;
  login?: string;
  name?: string | null;
  email?: string | null;
  avatar_url?: string | null;
}

interface GitHubEmail {
  email: string;
  primary: boolean;
  verified: boolean;
}

export async function GET(request: NextRequest) {
  const appUrl =
    process.env.NEXT_PUBLIC_APP_URL?.replace(/\/+$/, "") ||
    request.nextUrl.origin;

  const code = request.nextUrl.searchParams.get("code");
  const returnedState = request.nextUrl.searchParams.get("state");
  const expectedState = request.cookies.get(GITHUB_STATE_COOKIE)?.value;
  const savedNext = request.cookies.get(GITHUB_NEXT_COOKIE)?.value ?? "/";
  const safeNext =
    savedNext.startsWith("/") && !savedNext.startsWith("//") ? savedNext : "/";

  if (!code || !returnedState || !expectedState || returnedState !== expectedState) {
    return NextResponse.redirect(`${appUrl}/?auth_error=invalid_oauth_state`);
  }

  const clientId = process.env.GITHUB_OAUTH_CLIENT_ID;
  const clientSecret = process.env.GITHUB_OAUTH_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    return NextResponse.redirect(`${appUrl}/?auth_error=github_oauth_not_configured`);
  }

  try {
    const redirectUri = `${appUrl}/api/auth/callback/github`;

    const tokenRes = await fetch("https://github.com/login/oauth/access_token", {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        client_id: clientId,
        client_secret: clientSecret,
        code,
        redirect_uri: redirectUri,
      }),
    });

    const tokenData = (await tokenRes.json()) as GitHubTokenResponse;
    if (!tokenRes.ok || !tokenData.access_token) {
      console.error("[auth/callback/github] Token exchange failed:", tokenData);
      return NextResponse.redirect(`${appUrl}/?auth_error=token_exchange_failed`);
    }

    const ghHeaders = {
      Authorization: `Bearer ${tokenData.access_token}`,
      Accept: "application/vnd.github+json",
      "User-Agent": "VoxoraTTS",
    };

    const userRes = await fetch("https://api.github.com/user", {
      headers: ghHeaders,
    });
    const ghUser = (await userRes.json()) as GitHubUser;

    if (!userRes.ok || !ghUser.id) {
      console.error("[auth/callback/github] User fetch failed:", ghUser);
      return NextResponse.redirect(`${appUrl}/?auth_error=userinfo_failed`);
    }

    // Fetch verified primary email even when user hides email on their public GitHub profile
    let email = ghUser.email?.trim() || null;
    if (!email) {
      const emailsRes = await fetch("https://api.github.com/user/emails", {
        headers: ghHeaders,
      });
      if (emailsRes.ok) {
        const emails = (await emailsRes.json()) as GitHubEmail[];
        const primaryVerified = emails.find((e) => e.primary && e.verified);
        const anyVerified = emails.find((e) => e.verified);
        email = (primaryVerified ?? anyVerified ?? emails[0])?.email ?? null;
      }
    }

    if (!email) {
      email = `${ghUser.id}+${ghUser.login || "user"}@users.noreply.github.com`;
    }

    // Provision or link user in Cloudflare D1 (grants 100 trial credits on first signup)
    const profile = await upsertGitHubUser({
      githubId: String(ghUser.id),
      email,
      fullName: ghUser.name?.trim() || ghUser.login || null,
      avatarUrl: ghUser.avatar_url ?? null,
    });

    const sessionToken = await createSessionToken(profile.id);
    const response = NextResponse.redirect(`${appUrl}${safeNext}`);

    response.cookies.set(
      SESSION_COOKIE_NAME,
      sessionToken,
      getSessionCookieOptions()
    );
    response.cookies.delete(GITHUB_STATE_COOKIE);
    response.cookies.delete(GITHUB_NEXT_COOKIE);

    return response;
  } catch (error) {
    console.error("[auth/callback/github] Unhandled error:", error);
    return NextResponse.redirect(`${appUrl}/?auth_error=oauth_callback_failed`);
  }
}
