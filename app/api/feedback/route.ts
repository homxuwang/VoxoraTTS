import { createHash, randomUUID } from "crypto";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getSessionProfile } from "@/lib/auth/session";
import { insertUsabilityFeedback, isD1Configured } from "@/lib/db/d1";
import { VALID_FEEDBACK_NEED_IDS } from "@/lib/feedback";
import { getClientIp } from "@/lib/ratelimit";

const feedbackSchema = z.object({
  rating: z.number().int().min(1).max(5),
  workedWell: z.boolean().default(true),
  needs: z.array(z.string().max(40)).max(10).default([]),
  comment: z.string().trim().max(1500).optional().default(""),
  contactEmail: z
    .string()
    .trim()
    .max(200)
    .optional()
    .default("")
    .refine(
      (val) => val === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val),
      "Invalid email format"
    ),
  provider: z.string().max(40).optional(),
  voiceId: z.string().max(120).optional(),
  voiceName: z.string().max(160).optional(),
  charCount: z.number().int().min(0).max(100000).optional().default(0),
  isBrowserLocal: z.boolean().optional().default(false),
  locale: z.enum(["zh", "en"]).optional().default("zh"),
  pagePath: z.string().max(240).optional(),
});

export async function POST(request: NextRequest) {
  try {
    const body: unknown = await request.json().catch(() => null);
    const parsed = feedbackSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid feedback payload.",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const sanitizedNeeds = Array.from(
      new Set(data.needs.filter((id) => VALID_FEEDBACK_NEED_IDS.has(id)))
    );

    const profile = await getSessionProfile().catch(() => null);
    const clientIp = getClientIp(request.headers);
    const clientIpHash = clientIp
      ? createHash("sha256").update(`voxora-fb:${clientIp}`).digest("hex").slice(0, 32)
      : null;
    const userAgent = (request.headers.get("user-agent") || "").slice(0, 300) || null;

    const id = randomUUID();
    const dbReady = await isD1Configured();

    if (dbReady) {
      await insertUsabilityFeedback({
        id,
        userId: profile?.id ?? null,
        contactEmail: data.contactEmail || profile?.email || null,
        rating: data.rating,
        workedWell: data.workedWell,
        needs: sanitizedNeeds,
        comment: data.comment || null,
        provider: data.provider ?? null,
        voiceId: data.voiceId ?? null,
        voiceName: data.voiceName ?? null,
        charCount: data.charCount ?? 0,
        isBrowserLocal: Boolean(data.isBrowserLocal),
        locale: data.locale,
        pagePath: data.pagePath ?? null,
        clientIpHash,
        userAgent,
      });
    } else {
      console.info("[api/feedback] D1 not configured; received feedback:", {
        id,
        rating: data.rating,
        workedWell: data.workedWell,
        needs: sanitizedNeeds,
      });
    }

    return NextResponse.json(
      { ok: true, id },
      { status: 201, headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("[api/feedback] POST failed:", error);
    return NextResponse.json(
      { error: "Failed to save feedback. Please try again later." },
      { status: 500 }
    );
  }
}
