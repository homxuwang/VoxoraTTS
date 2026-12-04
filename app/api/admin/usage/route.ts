import { NextResponse, type NextRequest } from "next/server";
import { getAdminSession } from "@/lib/auth/admin";
import { getAdminUsageJobs } from "@/lib/db/admin";
import type { TTSJobStatus, TTSProviderName } from "@/types/database";

const VALID_PROVIDERS = new Set<string>([
  "all",
  "google",
  "opensource",
  "mimo",
  "breeze",
]);
const VALID_STATUSES = new Set<string>([
  "all",
  "completed",
  "failed",
  "pending",
]);

export async function GET(request: NextRequest) {
  const { profile, isAdmin, configured } = await getAdminSession();

  if (!profile) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401 }
    );
  }
  if (!isAdmin) {
    return NextResponse.json(
      {
        error: configured
          ? "Forbidden: admin privileges required."
          : "Admin access is not configured (set ADMIN_EMAILS).",
      },
      { status: 403 }
    );
  }

  try {
    const sp = request.nextUrl.searchParams;
    const page = Number(sp.get("page") ?? "1") || 1;
    const pageSize = Number(sp.get("pageSize") ?? "25") || 25;
    const search = sp.get("search") ?? "";
    const providerRaw = sp.get("provider") ?? "all";
    const statusRaw = sp.get("status") ?? "all";

    const provider = (
      VALID_PROVIDERS.has(providerRaw) ? providerRaw : "all"
    ) as "all" | TTSProviderName;
    const status = (
      VALID_STATUSES.has(statusRaw) ? statusRaw : "all"
    ) as "all" | TTSJobStatus;

    const result = await getAdminUsageJobs({
      page,
      pageSize,
      search,
      provider,
      status,
    });

    return NextResponse.json(result, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("[api/admin/usage] GET failed:", error);
    return NextResponse.json(
      { error: "Failed to load TTS usage jobs." },
      { status: 500 }
    );
  }
}
