import type { Metadata } from "next";
import { HistoryClient } from "@/components/HistoryClient";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { CreditTransaction, TTSJob } from "@/types/database";

export const metadata: Metadata = {
  title: "History",
  description:
    "Replay and download your past VoxoraTTS audio generations stored on Cloudflare R2.",
};

export default async function HistoryPage() {
  const isStaticPreview = process.env.GITHUB_PAGES === "true";

  let initialJobs: TTSJob[] = [];
  let initialTransactions: CreditTransaction[] = [];

  if (!isStaticPreview) {
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (user) {
        const [jobsRes, txRes] = await Promise.all([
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

        initialJobs = (jobsRes.data as TTSJob[] | null) ?? [];
        initialTransactions = (txRes.data as CreditTransaction[] | null) ?? [];
      }
    }
  }

  return (
    <HistoryClient
      initialJobs={initialJobs}
      initialTransactions={initialTransactions}
    />
  );
}
