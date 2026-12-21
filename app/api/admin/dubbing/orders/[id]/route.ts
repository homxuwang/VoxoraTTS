import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import {
  deleteDubbingOrder,
  getDubbingOrder,
  updateDubbingOrder,
  type DubbingOrderPatch,
} from "@/lib/db/dubbing";
import { NO_STORE, requireDubbingAdmin } from "@/lib/dubbing/admin-guard";
import {
  DUBBING_CONTACT_CHANNELS,
  DUBBING_LANGUAGES,
  DUBBING_ORDER_STATUSES,
  type DubbingLanguage,
} from "@/lib/dubbing/config";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_request: NextRequest, context: Ctx) {
  const denied = await requireDubbingAdmin();
  if (denied) return denied;
  const { id } = await context.params;
  const order = await getDubbingOrder(id);
  if (!order) return NextResponse.json({ error: "Order not found." }, { status: 404 });
  return NextResponse.json({ order }, { headers: NO_STORE });
}

const nullableText = (max: number) => z.string().trim().max(max).nullable().optional();

const patchSchema = z
  .object({
    shopName: z.string().trim().min(1).max(120),
    contactName: nullableText(60),
    contactChannel: z.enum(DUBBING_CONTACT_CHANNELS),
    contactValue: z.string().trim().min(1).max(120),
    shopUrl: nullableText(300),
    platform: nullableText(60),
    productCategory: nullableText(60),
    targetLanguages: z
      .array(z.enum(DUBBING_LANGUAGES as unknown as [string, ...string[]]))
      .min(1)
      .max(3),
    sourceScript: z.string().max(5000),
    customerNotes: nullableText(1000),
    status: z.enum(DUBBING_ORDER_STATUSES),
    lostReason: nullableText(300),
    priceCny: z.number().min(0).max(100000),
    generationCostOverrideCny: z.number().min(0).max(100000).nullable(),
    humanMinutes: z.number().int().min(0).max(100000),
    repurchased: z.boolean(),
    satisfaction: z.number().int().min(1).max(5).nullable(),
    adminNotes: nullableText(3000),
  })
  .partial();

export async function PATCH(request: NextRequest, context: Ctx) {
  const denied = await requireDubbingAdmin();
  if (denied) return denied;
  const { id } = await context.params;

  const parsed = patchSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid payload" },
      { status: 400 }
    );
  }
  try {
    const patch = parsed.data as DubbingOrderPatch & { targetLanguages?: DubbingLanguage[] };
    await updateDubbingOrder(id, patch);
    const order = await getDubbingOrder(id);
    if (!order) return NextResponse.json({ error: "Order not found." }, { status: 404 });
    return NextResponse.json({ order }, { headers: NO_STORE });
  } catch (error) {
    console.error("[api/admin/dubbing/orders/:id] PATCH failed:", error);
    return NextResponse.json({ error: "更新失败" }, { status: 500 });
  }
}

export async function DELETE(_request: NextRequest, context: Ctx) {
  const denied = await requireDubbingAdmin();
  if (denied) return denied;
  const { id } = await context.params;
  try {
    await deleteDubbingOrder(id);
    return NextResponse.json({ ok: true }, { headers: NO_STORE });
  } catch (error) {
    console.error("[api/admin/dubbing/orders/:id] DELETE failed:", error);
    return NextResponse.json({ error: "删除失败" }, { status: 500 });
  }
}
