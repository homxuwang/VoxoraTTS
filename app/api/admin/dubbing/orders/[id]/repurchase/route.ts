import { randomUUID } from "crypto";
import { NextResponse, type NextRequest } from "next/server";
import { createDubbingRepurchase } from "@/lib/db/dubbing";
import { NO_STORE, requireDubbingAdmin } from "@/lib/dubbing/admin-guard";

/** POST /api/admin/dubbing/orders/:id/repurchase — log a returning customer's next order. */
export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const denied = await requireDubbingAdmin();
  if (denied) return denied;
  const { id } = await context.params;
  const newId = randomUUID();
  try {
    const ok = await createDubbingRepurchase(id, newId);
    if (!ok) return NextResponse.json({ error: "Order not found." }, { status: 404 });
    return NextResponse.json({ ok: true, id: newId }, { status: 201, headers: NO_STORE });
  } catch (error) {
    console.error("[api/admin/dubbing/repurchase] failed:", error);
    return NextResponse.json({ error: "创建复购订单失败" }, { status: 500 });
  }
}
