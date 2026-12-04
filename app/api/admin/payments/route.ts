import { NextResponse, type NextRequest } from "next/server";
import { getAdminSession } from "@/lib/auth/admin";
import { getAdminPayments } from "@/lib/db/admin";
import type { CreditTransactionType } from "@/types/database";

const VALID_TYPES = new Set<string>([
  "all",
  "purchase",
  "signup_bonus",
  "usage",
  "refund",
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
    const typeRaw = sp.get("type") ?? "purchase";
    const type = (VALID_TYPES.has(typeRaw) ? typeRaw : "purchase") as
      | "all"
      | CreditTransactionType;

    const result = await getAdminPayments({
      page,
      pageSize,
      search,
      type,
    });

    return NextResponse.json(result, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("[api/admin/payments] GET failed:", error);
    return NextResponse.json(
      { error: "Failed to load payments ledger." },
      { status: 500 }
    );
  }
}
