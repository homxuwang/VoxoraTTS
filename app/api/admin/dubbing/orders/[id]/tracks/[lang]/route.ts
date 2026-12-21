import { randomUUID } from "crypto";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import {
  addDubbingOrderCost,
  getDubbingOrder,
  recordDubbingTrackGeneration,
  upsertDubbingTrack,
} from "@/lib/db/dubbing";
import { NO_STORE, parseDubbingLanguage, requireDubbingAdmin } from "@/lib/dubbing/admin-guard";
import { getDefaultDubbingVoice, isAllowedDubbingVoice } from "@/lib/dubbing/config";
import { computeCharCostCny, resolveCostBucket } from "@/lib/dubbing/cost";
import { machineTranslate } from "@/lib/dubbing/translate";
import { uploadDubbingAudioToR2 } from "@/lib/r2";
import { getTTSProvider, getVoiceById, normalizeTTSText } from "@/lib/tts";

type Ctx = { params: Promise<{ id: string; lang: string }> };

async function resolve(context: Ctx) {
  const { id, lang: rawLang } = await context.params;
  const lang = parseDubbingLanguage(rawLang);
  return { id, lang };
}

const patchSchema = z
  .object({
    translatedText: z.string().max(5000),
    voiceId: z.string().max(120).nullable(),
    speakingRate: z.number().min(0.5).max(2),
    translationOk: z.boolean(),
    pronunciationOk: z.boolean(),
    reviewerNote: z.string().max(1000).nullable(),
  })
  .partial();

/** PATCH — save translation text, voice choice, and human review checkboxes. */
export async function PATCH(request: NextRequest, context: Ctx) {
  const denied = await requireDubbingAdmin();
  if (denied) return denied;
  const { id, lang } = await resolve(context);
  if (!lang) return NextResponse.json({ error: "Unsupported language." }, { status: 400 });

  const parsed = patchSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid payload" },
      { status: 400 }
    );
  }
  if (parsed.data.voiceId && !isAllowedDubbingVoice(lang, parsed.data.voiceId)) {
    return NextResponse.json({ error: "Voice not allowed for this language." }, { status: 400 });
  }
  await upsertDubbingTrack(id, lang, parsed.data);
  const order = await getDubbingOrder(id);
  return NextResponse.json({ order }, { headers: NO_STORE });
}

const actionSchema = z.object({
  action: z.enum(["translate", "generate"]),
  voiceId: z.string().max(120).optional(),
  speakingRate: z.number().min(0.5).max(2).optional(),
});

/**
 * POST — `{ action: "translate" }` runs machine first-pass translation,
 *        `{ action: "generate" }` synthesizes the MP3 for this language.
 * Both add their upstream cost to the order's generation cost.
 */
export async function POST(request: NextRequest, context: Ctx) {
  const denied = await requireDubbingAdmin();
  if (denied) return denied;
  const { id, lang } = await resolve(context);
  if (!lang) return NextResponse.json({ error: "Unsupported language." }, { status: 400 });

  const parsed = actionSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid action." }, { status: 400 });
  }

  const order = await getDubbingOrder(id);
  if (!order) return NextResponse.json({ error: "Order not found." }, { status: 404 });
  const track = order.tracks?.find((t) => t.language === lang);

  if (parsed.data.action === "translate") {
    const source = order.source_script.trim();
    if (!source) {
      return NextResponse.json({ error: "请先填写并保存中文文案。" }, { status: 400 });
    }
    try {
      const mt = await machineTranslate(source, lang);
      await upsertDubbingTrack(id, lang, { translatedText: mt.text, translationOk: false });
      await addDubbingOrderCost(id, mt.costCny, mt.charCount);
      return NextResponse.json(
        { order: await getDubbingOrder(id), costCny: mt.costCny },
        { headers: NO_STORE }
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "机器初译失败";
      return NextResponse.json({ error: message }, { status: 502 });
    }
  }

  // ---- generate ----
  const text = normalizeTTSText(track?.translated_text ?? "");
  if (!text) {
    return NextResponse.json({ error: "请先填写并保存该语言的译文。" }, { status: 400 });
  }
  const voiceId = parsed.data.voiceId || track?.voice_id || getDefaultDubbingVoice(lang);
  if (!isAllowedDubbingVoice(lang, voiceId)) {
    return NextResponse.json({ error: "Voice not allowed for this language." }, { status: 400 });
  }
  const voice = getVoiceById(voiceId);
  if (!voice) return NextResponse.json({ error: "Voice not found." }, { status: 400 });

  const provider = getTTSProvider(voice.provider);
  if (Array.from(text).length > provider.maxCharacters) {
    return NextResponse.json(
      { error: `译文超过该音色单次上限 ${provider.maxCharacters} 字符，请拆分或换音色。` },
      { status: 400 }
    );
  }

  const speakingRate = parsed.data.speakingRate ?? track?.speaking_rate ?? 1;
  if (parsed.data.speakingRate !== undefined) {
    await upsertDubbingTrack(id, lang, { speakingRate });
  }

  try {
    const result = await provider.synthesize({
      text,
      voiceId: voice.id,
      languageCode: voice.languageCode,
      outputFormat: "mp3",
      idempotencyKey: randomUUID(),
      extraParams: { speakingRate },
    });

    const charCount = result.charCount || Array.from(text).length;
    const costCny = computeCharCostCny(resolveCostBucket(voice.provider, voice.id), charCount);

    let publicUrl: string | null = null;
    let r2Key: string | null = null;
    try {
      const uploaded = await uploadDubbingAudioToR2(
        `${id}/${lang}-${Date.now()}.mp3`,
        result.audioBuffer,
        result.contentType || "audio/mpeg"
      );
      publicUrl = uploaded.publicUrl;
      r2Key = publicUrl ? uploaded.key : null;
    } catch (uploadErr) {
      console.warn("[api/admin/dubbing/tracks] R2 upload failed:", uploadErr);
    }

    await recordDubbingTrackGeneration({
      orderId: id,
      language: lang,
      voiceId: voice.id,
      provider: voice.provider,
      charCount,
      costCny,
      audioUrl: publicUrl,
      r2Key,
    });

    return NextResponse.json(
      {
        order: await getDubbingOrder(id),
        costCny,
        // Without R2 (local dev) return the clip inline so it can still be reviewed & downloaded.
        inlineAudio: publicUrl
          ? null
          : `data:${result.contentType || "audio/mpeg"};base64,${result.audioBuffer.toString("base64")}`,
      },
      { headers: NO_STORE }
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "合成失败";
    console.error("[api/admin/dubbing/tracks] generate failed:", message);
    return NextResponse.json({ error: `合成失败：${message}` }, { status: 502 });
  }
}
