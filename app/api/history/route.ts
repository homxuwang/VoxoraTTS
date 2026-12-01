import { NextResponse } from "next/server";
import { getSessionProfile } from "@/lib/auth/session";
import { getUserHistory } from "@/lib/db/d1";

export async function GET() {
  const profile = await getSessionProfile();

  if (!profile) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401 }
    );
  }

  const { jobs, transactions } = await getUserHistory(profile.id);

  return NextResponse.json({
    user: {
      id: profile.id,
      email: profile.email,
    },
    profile,
    jobs,
    transactions,
  });
}
