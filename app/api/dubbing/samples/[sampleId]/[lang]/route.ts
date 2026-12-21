import { createHash, randomUUID } from "crypto";
import { NextResponse, type NextRequest } from "next/server";
import { notifyApiError } from "@/lib/alerts";
import { getDubbingSample } from "@/lib/dubbing/config";
import { parseDubbingLanguage } from "@/lib/dubbing/admin-guard";
import { getVoicePreviewFromR2, saveVoicePreviewToR2 } from "@/lib/r2";
import { checkDubbingRateLimit, getClientIp } from "@/lib/ratelimit";
import { getTTSProvider, getVoiceById } from "@/lib/tts";

const AUDIO_CACHE = "public, max-age=604800, s-maxage=2592000";

/**
 * GET /api/dubbing/samples/:sampleId/:lang
 *
 * Serves the landing page's real listening samples. Each clip is synthesized
 * once with the exact voice listed in `DUBBING_SAMPLES`, then persisted in R2
 * (keyed by a hash of text + voice, so editing a sample regenerates it).
 */
export async function GET(
  request: NextRequest,
  context: { params: Promise<{ sampleId: string; lang: string }> }
) {
  const { sampleId, lang: rawLang } = await context.params;
  const sample = getDubbingSample(sampleId);
  const lang = parseDubbingLanguage(rawLang);
  if (!sample || !lang) {
    return NextResponse.json({ error: "Sample not found." }, { status: 404 });
  }

  const track = sample.tracks[lang];
  const voice = getVoiceById(track.voiceId);
  if (!voice) {
    return NextResponse.json({ error: "Sample voice not found." }, { status: 404 });
  }

  const digest = createHash("sha256")
    .update(`${track.voiceId}\u0000${track.text}`)
    .digest("hex")
    .slice(0, 12);
  const cacheKey = `dubbing_${sample.id}_${lang}_${digest}`;

  try {
    const cached = await getVoicePreviewFromR2(cacheKey);
    if (cached) {
      return new NextResponse(cached.body, {
        headers: {
          "Content-Type": cached.contentType,
          "Cache-Control": AUDIO_CACHE,
          "X-Sample-Cache": "HIT",
        },
      });
    }
  } catch (err) {
    console.warn("[api/dubbing/samples] R2 read warning:", err);
  }

  const ip = getClientIp(request.headers);
  if (!(await checkDubbingRateLimit("sample", ip, 20, 60))) {
    return NextResponse.json({ error: "请求过于频繁，请稍后再试。" }, { status: 429 });
  }

  try {
    const result = await getTTSProvider(voice.provider).synthesize({
      text: track.text,
      voiceId: voice.id,
      languageCode: voice.languageCode,
      outputFormat: "mp3",
      idempotencyKey: randomUUID(),
      extraParams: { speakingRate: 1.0 },
    });

    try {
      await saveVoicePreviewToR2(cacheKey, result.audioBuffer, result.contentType);
    } catch (saveErr) {
      console.warn("[api/dubbing/samples] R2 save warning:", saveErr);
    }

    const body = result.audioBuffer.buffer.slice(
      result.audioBuffer.byteOffset,
      result.audioBuffer.byteOffset + result.audioBuffer.byteLength
    ) as ArrayBuffer;

    return new NextResponse(body, {
      headers: {
        "Content-Type": result.contentType || "audio/mpeg",
        "Cache-Control": AUDIO_CACHE,
        "X-Sample-Cache": "MISS",
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Synthesis failed.";
    console.error(`[api/dubbing/samples] ${sample.id}/${lang} failed:`, message);
    notifyApiError({
      source: "/api/dubbing/samples",
      provider: voice.provider,
      voiceId: voice.id,
      statusCode: 502,
      error,
    });
    return NextResponse.json({ error: "试听音频暂时不可用。" }, { status: 502 });
  }
}
