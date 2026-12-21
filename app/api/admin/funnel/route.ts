import { NextResponse, type NextRequest } from "next/server";
import { getFunnelDashboardData } from "@/lib/db/checkout-events";
import { NO_STORE, requireDubbingAdmin } from "@/lib/dubbing/admin-guard";

/** GET /api/admin/funnel?days=14 — checkout hesitation & drop-off summary. */
export async function GET(request: NextRequest) {
  const denied = await requireDubbingAdmin();
  if (denied) return denied;

  const rawDays = Number(request.nextUrl.searchParams.get("days") ?? "14");
  const days = Number.isFinite(rawDays) ? rawDays : 14;

  try {
    const data = await getFunnelDashboardData(days);
    return NextResponse.json(data, { headers: NO_STORE });
  } catch (error) {
    console.error("[api/admin/funnel] GET failed:", error);
    return NextResponse.json(
      { error: "加载付款漏斗数据失败（是否已执行 0010_checkout_events 迁移？）" },
      { status: 500 }
    );
  }
}
