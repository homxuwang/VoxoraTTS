import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getAdminSession } from "@/lib/auth/admin";
import {
  getAdminErrorLogs,
  updateAdminErrorLogStatus,
} from "@/lib/db/admin";

const patchSchema = z
  .object({
    id: z.string().min(1).max(80).optional(),
    fingerprint: z.string().min(1).max(64).optional(),
    status: z.enum(["open", "resolved", "ignored"]),
  })
  .refine((val) => Boolean(val.id || val.fingerprint), {
    message: "Either id or fingerprint is required.",
  });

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
    const source = sp.get("source") ?? "all";
    const severity = sp.get("severity") ?? "all";
    const status = sp.get("status") ?? "all";

    const result = await getAdminErrorLogs({
      page,
      pageSize,
      search,
      source,
      severity,
      status,
    });

    return NextResponse.json(result, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("[api/admin/errors] GET failed:", error);
    return NextResponse.json(
      { error: "Failed to load client error logs." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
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
    const body: unknown = await request.json().catch(() => null);
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid update payload." },
        { status: 400 }
      );
    }

    const { updated } = await updateAdminErrorLogStatus(parsed.data);
    return NextResponse.json(
      { ok: true, updated },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("[api/admin/errors] PATCH failed:", error);
    return NextResponse.json(
      { error: "Failed to update error log status." },
      { status: 500 }
    );
  }
}
