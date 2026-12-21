import { randomUUID } from "crypto";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { insertDubbingOrder, listDubbingOrders } from "@/lib/db/dubbing";
import { NO_STORE, requireDubbingAdmin } from "@/lib/dubbing/admin-guard";
import {
  DUBBING_CONTACT_CHANNELS,
  DUBBING_LANGUAGES,
  DUBBING_ORDER_STATUSES,
  DUBBING_PILOT,
  type DubbingLanguage,
} from "@/lib/dubbing/config";

/** GET /api/admin/dubbing/orders — all pilot orders (pilot volume is small, no paging). */
export async function GET() {
  const denied = await requireDubbingAdmin();
  if (denied) return denied;
  try {
    const orders = await listDubbingOrders();
    return NextResponse.json(
      { orders, pilotStart: process.env.DUBBING_PILOT_START ?? null },
      { headers: NO_STORE }
    );
  } catch (error) {
    console.error("[api/admin/dubbing/orders] GET failed:", error);
    return NextResponse.json(
      { error: "加载订单失败（是否已执行 0009_dubbing_pilot 迁移？）" },
      { status: 500 }
    );
  }
}

const createSchema = z.object({
  shopName: z.string().trim().min(1).max(120),
  contactName: z.string().trim().max(60).optional().default(""),
  contactChannel: z.enum(DUBBING_CONTACT_CHANNELS).default("wechat"),
  contactValue: z.string().trim().min(1).max(120),
  shopUrl: z.string().trim().max(300).optional().default(""),
  platform: z.string().trim().max(60).optional().default(""),
  productCategory: z.string().trim().max(60).optional().default(""),
  sourceScript: z.string().max(5000).optional().default(""),
  status: z.enum(DUBBING_ORDER_STATUSES).default("contacted"),
  priceCny: z.number().min(0).max(100000).default(DUBBING_PILOT.priceCny),
  source: z.string().trim().max(40).optional().default("manual"),
});

/** POST /api/admin/dubbing/orders — manually log a lead from WeChat groups, DMs, etc. */
export async function POST(request: NextRequest) {
  const denied = await requireDubbingAdmin();
  if (denied) return denied;

  const parsed = createSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid payload" },
      { status: 400 }
    );
  }
  const d = parsed.data;
  const id = randomUUID();
  try {
    await insertDubbingOrder({
      id,
      shopName: d.shopName,
      contactName: d.contactName || null,
      contactChannel: d.contactChannel,
      contactValue: d.contactValue,
      shopUrl: d.shopUrl || null,
      platform: d.platform || null,
      productCategory: d.productCategory || null,
      targetLanguages: [...DUBBING_LANGUAGES] as DubbingLanguage[],
      sourceScript: d.sourceScript,
      customerNotes: null,
      status: d.status,
      priceCny: d.priceCny,
      source: d.source || "manual",
      utmSource: null,
      clientIpHash: null,
    });
    return NextResponse.json({ ok: true, id }, { status: 201, headers: NO_STORE });
  } catch (error) {
    console.error("[api/admin/dubbing/orders] POST failed:", error);
    return NextResponse.json({ error: "创建订单失败" }, { status: 500 });
  }
}
