import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getAdminSession } from "@/lib/auth/admin";
import {
  adminAdjustUserCredits,
  adminUpdateUserTier,
  getAdminUsers,
} from "@/lib/db/admin";

const patchUserSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("adjust_credits"),
    userId: z.string().min(1),
    delta: z.number().int().refine((n) => n !== 0, "Delta cannot be 0"),
    reason: z.string().max(240).optional().default(""),
  }),
  z.object({
    action: z.literal("set_tier"),
    userId: z.string().min(1),
    tier: z.enum(["free", "pro"]),
  }),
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
    const pageSize = Number(sp.get("pageSize") ?? "20") || 20;
    const search = sp.get("search") ?? "";
    const tierRaw = sp.get("tier") ?? "all";
    const tier =
      tierRaw === "pro" || tierRaw === "free" ? tierRaw : "all";
    const authRaw = sp.get("auth") ?? "all";
    const authProvider =
      authRaw === "google" || authRaw === "github" || authRaw === "email"
        ? authRaw
        : "all";

    const result = await getAdminUsers({
      page,
      pageSize,
      search,
      tier,
      authProvider,
    });

    return NextResponse.json(result, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("[api/admin/users] GET failed:", error);
    return NextResponse.json(
      { error: "Failed to load users list." },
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
    const parsed = patchUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid request payload." },
        { status: 400 }
      );
    }

    const data = parsed.data;
    if (data.action === "adjust_credits") {
      const updated = await adminAdjustUserCredits({
        userId: data.userId,
        delta: data.delta,
        reason: data.reason,
        adminEmail: profile.email ?? profile.id,
      });
      return NextResponse.json({ profile: updated });
    }

    const updated = await adminUpdateUserTier({
      userId: data.userId,
      tier: data.tier,
    });
    return NextResponse.json({ profile: updated });
  } catch (error) {
    console.error("[api/admin/users] PATCH failed:", error);
    const message =
      error instanceof Error ? error.message : "Failed to update user.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
