import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/admin";
import { isD1Configured } from "@/lib/db/d1";
import { DUBBING_LANGUAGES, type DubbingLanguage } from "./config";

/**
 * Shared guard for `/api/admin/dubbing/*`. Returns a ready-to-send error
 * response, or `null` when the caller is an admin and D1 is reachable.
 */
export async function requireDubbingAdmin(): Promise<NextResponse | null> {
  const { profile, isAdmin, configured } = await getAdminSession();
  if (!profile) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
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
  if (!(await isD1Configured())) {
    return NextResponse.json(
      { error: "Cloudflare D1 is not configured; pilot orders cannot be stored." },
      { status: 503 }
    );
  }
  return null;
}

export function parseDubbingLanguage(value: string): DubbingLanguage | null {
  return (DUBBING_LANGUAGES as readonly string[]).includes(value)
    ? (value as DubbingLanguage)
    : null;
}

export const NO_STORE = { "Cache-Control": "no-store" } as const;
