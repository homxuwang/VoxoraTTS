import type { Metadata } from "next";
import { AdminDubbingClient } from "@/components/AdminDubbingClient";
import { getAdminSession } from "@/lib/auth/admin";

export const metadata: Metadata = {
  title: "跨境配音两周试点 · Admin",
  description: "VoxoraTTS 跨境电商三语配音包两周试验：线索跟进、三语交付、生成成本、人工耗时与复购统计。",
  robots: { index: false, follow: false },
};

export default async function AdminDubbingPage() {
  const isStaticPreview = process.env.GITHUB_PAGES === "true";

  if (isStaticPreview) {
    return (
      <AdminDubbingClient
        initialAuthorized={false}
        adminConfigured={false}
        currentUserEmail={null}
      />
    );
  }

  const { profile, isAdmin, configured } = await getAdminSession();

  return (
    <AdminDubbingClient
      initialAuthorized={isAdmin}
      adminConfigured={configured}
      currentUserEmail={profile?.email ?? null}
    />
  );
}
