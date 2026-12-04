import { NextResponse, type NextRequest } from "next/server";
import { getAdminSession } from "@/lib/auth/admin";
import { getAdminOverview } from "@/lib/db/admin";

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
    const daysParam = Number(request.nextUrl.searchParams.get("days") ?? "14");
    const days = Number.isFinite(daysParam) ? daysParam : 14;
    const overview = await getAdminOverview(days);
    return NextResponse.json(overview, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("[api/admin/overview] Failed:", error);
    return NextResponse.json(
      { error: "Failed to load admin overview metrics." },
      { status: 500 }
    );
  }
}
