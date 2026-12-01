import { NextResponse } from "next/server";
import { getSessionProfile } from "@/lib/auth/session";

export async function GET() {
  const profile = await getSessionProfile();
  return NextResponse.json({
    authenticated: Boolean(profile),
    profile,
    oauthConfigured: Boolean(process.env.GOOGLE_OAUTH_CLIENT_ID),
  });
}
