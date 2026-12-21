import { createHash, randomUUID } from "crypto";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getSessionProfile } from "@/lib/auth/session";
import {
  CHECKOUT_EVENT_TYPES,
  insertCheckoutEvents,
  type CheckoutEventInsert,
} from "@/lib/db/checkout-events";
import { isD1Configured } from "@/lib/db/d1";
import { checkDubbingRateLimit, getClientIp } from "@/lib/ratelimit";

const singleEventSchema = z.object({
  sessionId: z.string().trim().min(6).max(64),
  pagePath: z.string().trim().min(1).max(160),
  eventType: z.enum(CHECKOUT_EVENT_TYPES),
  target: z.string().trim().max(120).optional().nullable(),
  dwellMs: z.number().min(0).max(3_600_000).optional().default(0),
  scrollDepth: z.number().min(0).max(100).optional().default(0),
  isAuthenticated: z.boolean().optional().default(false),
  metadata: z.record(z.string(), z.unknown()).optional().default({}),
});

const payloadSchema = z.union([
  singleEventSchema.transform((e) => [e]),
  z.object({ events: z.array(singleEventSchema).min(1).max(20) }).transform((o) => o.events),
]);

/**
 * POST /api/analytics/checkout
 * Lightweight beacon / fetch collector for pricing & dubbing hesitation events.
 */
export async function POST(request: NextRequest) {
  try {
    const rawText = await request.text();
    if (!rawText || rawText.length > 32_768) {
      return NextResponse.json({ ok: false }, { status: 400 });
    }
    const parsed = payloadSchema.safeParse(JSON.parse(rawText));
    if (!parsed.success) {
      return NextResponse.json({ ok: false }, { status: 400 });
    }

    const ip = getClientIp(request.headers);
    if (!(await checkDubbingRateLimit("sample", `chk:${ip}`, 120, 60))) {
      return NextResponse.json({ ok: false }, { status: 429 });
    }

    if (!(await isD1Configured())) {
      return NextResponse.json({ ok: true, stored: 0 }, { status: 202 });
    }

    const profile = await getSessionProfile().catch(() => null);
    const ipHash = ip
      ? createHash("sha256").update(`voxora-chk:${ip}`).digest("hex").slice(0, 32)
      : null;

    const rows: CheckoutEventInsert[] = parsed.data.map((ev) => ({
      id: randomUUID(),
      sessionId: ev.sessionId,
      pagePath: ev.pagePath,
      eventType: ev.eventType,
      target: ev.target ?? null,
      dwellMs: ev.dwellMs,
      scrollDepth: ev.scrollDepth,
      isAuthenticated: Boolean(ev.isAuthenticated || profile),
      userId: profile?.id ?? null,
      metadata: ev.metadata,
      clientIpHash: ipHash,
    }));

    await insertCheckoutEvents(rows);
    return NextResponse.json(
      { ok: true, stored: rows.length },
      { status: 201, headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.warn("[api/analytics/checkout] failed:", error);
    return NextResponse.json({ ok: false }, { status: 202 });
  }
}
