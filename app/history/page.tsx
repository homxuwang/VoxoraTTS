import type { Metadata } from "next";
import { HistoryClient } from "@/components/HistoryClient";
import { getSessionProfile } from "@/lib/auth/session";
import { getUserHistory } from "@/lib/db/d1";
import type { CreditTransaction, TTSJob } from "@/types/database";

export const metadata: Metadata = {
  title: "历史记录 · History",
  description:
    "Replay and download your past VoxoraTTS audio generations stored on Cloudflare R2.",
  robots: {
    index: false,
    follow: false,
  },
};

export default async function HistoryPage() {
  const isStaticPreview = process.env.GITHUB_PAGES === "true";

  let initialJobs: TTSJob[] = [];
  let initialTransactions: CreditTransaction[] = [];

  if (!isStaticPreview) {
    const profile = await getSessionProfile();
    if (profile) {
      const history = await getUserHistory(profile.id);
      initialJobs = history.jobs;
      initialTransactions = history.transactions;
    }
  }

  return (
    <HistoryClient
      initialJobs={initialJobs}
      initialTransactions={initialTransactions}
    />
  );
}
