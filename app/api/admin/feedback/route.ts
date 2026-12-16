import { NextResponse, type NextRequest } from "next/server";
import { getAdminSession } from "@/lib/auth/admin";
import { getAdminFeedbackList } from "@/lib/db/admin";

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
    const pageSize = Number(sp.get("pageSize") ?? "20") || 20;
    const search = sp.get("search") ?? "";
    const ratingParam = sp.get("rating") ?? "all";
    const rating =
      ratingParam !== "all" && /^[1-5]$/.test(ratingParam)
        ? Number(ratingParam)
        : undefined;

    const result = await getAdminFeedbackList({
      page,
      pageSize,
      search,
      rating,
    });

    return NextResponse.json(result, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("[api/admin/feedback] GET failed:", error);
    return NextResponse.json(
      { error: "Failed to load usability feedback." },
      { status: 500 }
    );
  }
}
