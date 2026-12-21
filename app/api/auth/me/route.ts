import { NextResponse } from "next/server";
import { isAdminProfile } from "@/lib/auth/admin";
import { getSessionProfile } from "@/lib/auth/session";
import { hasUserPurchasedPlan, isD1Configured } from "@/lib/db/d1";

export async function GET() {
  const profile = await getSessionProfile();
  let hasPurchasedTrialPack = false;

  if (profile && (await isD1Configured())) {
    try {
      hasPurchasedTrialPack = await hasUserPurchasedPlan(profile.id, "trial_pack");
    } catch (error) {
      console.warn("[api/auth/me] Failed to check trial_pack status:", error);
    }
  }

  return NextResponse.json({
    authenticated: Boolean(profile),
    profile,
    isAdmin: isAdminProfile(profile),
    hasPurchasedTrialPack,
    oauthConfigured: Boolean(process.env.GOOGLE_OAUTH_CLIENT_ID),
  });
}
