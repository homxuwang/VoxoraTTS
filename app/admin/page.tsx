import type { Metadata } from "next";
import { AdminDashboardClient } from "@/components/AdminDashboardClient";
import { getAdminSession } from "@/lib/auth/admin";
import { getAdminOverview, type AdminOverviewData } from "@/lib/db/admin";

export const metadata: Metadata = {
  title: "管理后台 · Admin Console",
  description:
    "VoxoraTTS internal operations dashboard for monitoring registered users, Stripe payments, and TTS usage.",
  robots: {
    index: false,
    follow: false,
  },
};

export default async function AdminPage() {
  const isStaticPreview = process.env.GITHUB_PAGES === "true";

  if (isStaticPreview) {
    return (
      <AdminDashboardClient
        initialOverview={null}
        initialAuthorized={false}
        adminConfigured={false}
        currentUserEmail={null}
      />
    );
  }

  const { profile, isAdmin, configured } = await getAdminSession();
  let initialOverview: AdminOverviewData | null = null;

  if (isAdmin) {
    try {
      initialOverview = await getAdminOverview(14);
    } catch (error) {
      console.error("[app/admin/page] Failed to load overview:", error);
    }
  }

  return (
    <AdminDashboardClient
      initialOverview={initialOverview}
      initialAuthorized={isAdmin}
      adminConfigured={configured}
      currentUserEmail={profile?.email ?? null}
    />
  );
}
