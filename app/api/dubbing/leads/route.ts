import { createHash, randomUUID } from "crypto";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { isD1Configured } from "@/lib/db/d1";
import { insertDubbingOrder } from "@/lib/db/dubbing";
import {
  DUBBING_CONTACT_CHANNELS,
  DUBBING_CONTACT_LABELS,
  DUBBING_LANGUAGES,
  DUBBING_PILOT,
} from "@/lib/dubbing/config";
import { isEmailSenderConfigured, sendTransactionalEmail } from "@/lib/email";
import { runInBackground } from "@/lib/cloudflare";
import { checkDubbingRateLimit, getClientIp } from "@/lib/ratelimit";

const leadSchema = z.object({
  shopName: z.string().trim().min(1, "请填写店铺名称").max(120),
  contactName: z.string().trim().max(60).optional().default(""),
  contactChannel: z.enum(DUBBING_CONTACT_CHANNELS).default("wechat"),
  contactValue: z.string().trim().min(2, "请填写联系方式").max(120),
  shopUrl: z.string().trim().max(300).optional().default(""),
  platform: z.string().trim().max(60).optional().default(""),
  productCategory: z.string().trim().max(60).optional().default(""),
  targetLanguages: z
    .array(z.enum(DUBBING_LANGUAGES as unknown as [string, ...string[]]))
    .min(1, "至少选择一种语言")
    .max(3)
    .default([...DUBBING_LANGUAGES]),
  sourceScript: z
    .string()
    .trim()
    .max(DUBBING_PILOT.maxScriptChars * 2, `文案请控制在 ${DUBBING_PILOT.maxScriptChars} 字左右`)
    .optional()
    .default(""),
  customerNotes: z.string().trim().max(1000).optional().default(""),
  utmSource: z.string().trim().max(80).optional().default(""),
  /** Honeypot — real users never see or fill this field. */
  website: z.string().optional().default(""),
});

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string
  );
}

async function notifyAdminsOfLead(summary: Record<string, string>): Promise<void> {
  const raw = process.env.DUBBING_LEAD_NOTIFY_EMAIL || process.env.ADMIN_EMAILS || "";
  const to = raw
    .split(/[,;\s]+/)
    .map((e) => e.trim())
    .filter((e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e));
  if (!to.length || !(await isEmailSenderConfigured())) return;

  const lines = Object.entries(summary).map(([k, v]) => `${k}: ${v}`);
  await sendTransactionalEmail({
    to,
    subject: `[配音试点] 新线索：${summary["店铺"] ?? ""}`,
    text: lines.join("\n"),
    html: `<h3>新的跨境配音试点申请</h3><ul>${lines
      .map((l) => `<li>${escapeHtml(l)}</li>`)
      .join("")}</ul><p>前往 /admin/dubbing 跟进。</p>`,
  });
}

export async function POST(request: NextRequest) {
  try {
    const body: unknown = await request.json().catch(() => null);
    const parsed = leadSchema.safeParse(body);
    if (!parsed.success) {
      const first = parsed.error.issues[0]?.message ?? "提交内容有误";
      return NextResponse.json({ error: first }, { status: 400 });
    }
    const data = parsed.data;

    // Silently accept bot submissions without storing them.
    if (data.website) {
      return NextResponse.json({ ok: true }, { status: 201 });
    }

    const ip = getClientIp(request.headers);
    if (!(await checkDubbingRateLimit("lead", ip, 5, 86_400))) {
      return NextResponse.json(
        { error: "提交过于频繁，请直接通过微信或邮件联系我们。" },
        { status: 429 }
      );
    }

    if (!(await isD1Configured())) {
      console.info("[api/dubbing/leads] D1 not configured; lead received:", {
        shop: data.shopName,
        channel: data.contactChannel,
      });
      return NextResponse.json(
        { error: "服务暂未就绪，请稍后再试或直接联系我们。" },
        { status: 503 }
      );
    }

    const id = randomUUID();
    const clientIpHash = ip
      ? createHash("sha256").update(`voxora-dub:${ip}`).digest("hex").slice(0, 32)
      : null;

    await insertDubbingOrder({
      id,
      shopName: data.shopName,
      contactName: data.contactName || null,
      contactChannel: data.contactChannel,
      contactValue: data.contactValue,
      shopUrl: data.shopUrl || null,
      platform: data.platform || null,
      productCategory: data.productCategory || null,
      targetLanguages: data.targetLanguages as typeof DUBBING_LANGUAGES[number][],
      sourceScript: data.sourceScript,
      customerNotes: data.customerNotes || null,
      priceCny: DUBBING_PILOT.priceCny,
      source: "landing",
      utmSource: data.utmSource || null,
      clientIpHash,
    });

    await runInBackground(
      notifyAdminsOfLead({
        店铺: data.shopName,
        平台: data.platform || "-",
        品类: data.productCategory || "-",
        联系方式: `${DUBBING_CONTACT_LABELS[data.contactChannel]} ${data.contactValue}`,
        语言: data.targetLanguages.join(", "),
        文案字数: String(Array.from(data.sourceScript).length),
      }).catch((err) => console.warn("[api/dubbing/leads] notify failed:", err))
    );

    return NextResponse.json({ ok: true, id }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("[api/dubbing/leads] POST failed:", error);
    return NextResponse.json({ error: "提交失败，请稍后重试。" }, { status: 500 });
  }
}
