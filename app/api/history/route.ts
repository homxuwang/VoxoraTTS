import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

export async function GET() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json(
      { user: null, profile: null, jobs: [], transactions: [] },
      { status: 200 }
    );
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401 }
    );
  }

  const [profileRes, jobsRes, txRes] = await Promise.all([
    supabase
      .from("profiles")
      .select(
        "id, email, full_name, avatar_url, credits_balance, tier, created_at"
      )
      .eq("id", user.id)
      .single(),
    supabase
      .from("tts_jobs")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(50),
    supabase
      .from("credit_transactions")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(30),
  ]);

  return NextResponse.json({
    user: {
      id: user.id,
      email: user.email,
    },
    profile: profileRes.data ?? null,
    jobs: jobsRes.data ?? [],
    transactions: txRes.data ?? [],
  });
}
