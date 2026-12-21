import type { Metadata } from "next";
import { AdminFunnelClient } from "@/components/AdminFunnelClient";
import { getAdminSession } from "@/lib/auth/admin";

export const metadata: Metadata = {
  title: "付款犹豫与流失监控 · Admin",
  description: "实时查看 /pricing 和 /dubbing 付款页的停留时长、悬停犹豫、登录拦截、余额不足与放弃原因。",
  robots: { index: false, follow: false },
};

export default async function AdminFunnelPage() {
  if (process.env.GITHUB_PAGES === "true") {
    return (
      <AdminFunnelClient
        initialAuthorized={false}
        adminConfigured={false}
        currentUserEmail={null}
      />
    );
  }

  const { profile, isAdmin, configured } = await getAdminSession();
  return (
    <AdminFunnelClient
      initialAuthorized={isAdmin}
      adminConfigured={configured}
      currentUserEmail={profile?.email ?? null}
    />
  );
}
