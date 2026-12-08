import { BreezeBlueClient } from "@breeze.blue/sdk";
import { createHash, randomUUID } from "crypto";
import { NextResponse, type NextRequest } from "next/server";
import { notifyApiError } from "@/lib/alerts";
import { getCloudflareBindings } from "@/lib/cloudflare";
import { getVoicePreviewFromR2, saveVoicePreviewToR2 } from "@/lib/r2";
import { getClientIp } from "@/lib/ratelimit";
import { getTTSProvider, getVoiceById } from "@/lib/tts";
import { loadBreezeAccountPool } from "@/lib/tts/breeze";
import { MIMO_VOICE_DESIGN_ID } from "@/lib/tts/mimo";
import { loadOpenSourceNodePool } from "@/lib/tts/opensource";
import type { TTSProviderName } from "@/types/database";

const PREVIEW_MISS_LIMIT_PER_MIN = 25;

async function checkPreviewMissRateLimit(ip: string): Promise<boolean> {
  const bindings = await getCloudflareBindings();
  const kv = bindings?.TTS_CACHE;
  if (!kv) return true;

  const minuteBucket = Math.floor(Date.now() / 60_000);
  const key = `rl:preview:${ip}:${minuteBucket}`;
  try {
    const raw = await kv.get(key);
    const count = raw ? Number.parseInt(raw, 10) || 0 : 0;
    if (count >= PREVIEW_MISS_LIMIT_PER_MIN) {
      return false;
    }
    await kv.put(key, String(count + 1), { expirationTtl: 120 });
    return true;
  } catch {
    return true;
  }
}

function buildPreviewR2Key(voiceId: string, sampleText: string): string {
  // Include a short hash of voiceId + sampleText so non-ASCII IDs (like MiMo "冰糖")
  // are URL/R2-safe and sample text updates automatically invalidate old previews.
  const digest = createHash("sha256")
    .update(`${voiceId}:${sampleText}`)
    .digest("hex")
    .slice(0, 12);
  const asciiSlug = voiceId
    .replace(/[^a-zA-Z0-9_-]/g, "_")
    .slice(0, 48);
  return `${asciiSlug}_${digest}`;
}

interface ResolvedPreviewTarget {
  id: string;
  name: string;
  provider: TTSProviderName;
  languageCode: string;
  sampleText: string;
  previewUrl?: string;
}

async function resolvePreviewTarget(
  voiceId: string
): Promise<ResolvedPreviewTarget | null> {
  // Reject legacy placeholder BreezeBlue IDs immediately without calling upstream APIs
  if (/^voc_breeze_/i.test(voiceId)) {
    return null;
  }

  const catalogVoice = getVoiceById(voiceId);
  if (catalogVoice) {
    // Do not attempt to synthesize self-hosted open-source voices when no nodes are configured
    if (
      catalogVoice.provider === "opensource" &&
      loadOpenSourceNodePool().length === 0
    ) {
      return null;
    }

    return {
      id: catalogVoice.id,
      name: catalogVoice.name,
      provider: catalogVoice.provider,
      languageCode: catalogVoice.languageCode,
      sampleText: catalogVoice.sampleText,
      previewUrl: catalogVoice.previewUrl,
    };
  }

  // Support dynamic live BreezeBlue voices fetched via /api/voices
  if (/^voc_[a-zA-Z0-9_-]{4,64}$/.test(voiceId)) {
    const apiKey = loadBreezeAccountPool()[0]?.value;
    if (!apiKey) return null;

    try {
      const client = new BreezeBlueClient({
        apiKey,
        baseUrl: process.env.BREEZE_API_BASE_URL || undefined,
        timeout: 10_000,
      });
      const liveVoice = await client.voices.get(voiceId);
      const langCode = String(liveVoice.languageCode || "en");
      const lower = langCode.toLowerCase();
      const sampleText = lower.startsWith("zh")
        ? "你好，这是一段高表现力情感语音试听，支持自由控制语气与停顿。"
        : lower.startsWith("ja")
          ? "こんにちは。表現力豊かな音声合成のサンプルです。"
          : lower.startsWith("ko")
            ? "안녕하세요. 자연스럽고 생생한 감정 음성 합성 샘플입니다."
            : lower.startsWith("fr")
              ? "Bonjour ! Voici un aperçu vocal expressif généré avec BreezeBlue v2."
              : lower.startsWith("de")
                ? "Hallo! Dies ist eine ausdrucksstarke Sprachprobe von BreezeBlue v2."
                : lower.startsWith("es")
                  ? "¡Hola! Esta es una muestra de voz expresiva generada con BreezeBlue v2."
                  : lower.startsWith("pt")
                    ? "Olá! Esta é uma amostra de voz expressiva gerada com BreezeBlue v2."
                    : lower.startsWith("it")
                      ? "Ciao! Questo è un esempio vocale espressivo generato con BreezeBlue v2."
                      : lower.startsWith("ru")
                        ? "Здравствуйте! Это выразительный голосовой образец от BreezeBlue v2."
                        : lower.startsWith("ar")
                          ? "مرحباً! هذه عينة صوتية معبرة وطبيعية من BreezeBlue v2."
                          : lower.startsWith("hi")
                            ? "नमस्ते! यह BreezeBlue v2 का एक स्वाभाविक और भावपूर्ण वॉइस सैंपल है।"
                            : lower.startsWith("id")
                              ? "Halo! Ini adalah contoh suara ekspresif dari BreezeBlue v2."
                              : lower.startsWith("vi")
                                ? "Xin chào! Đây là mẫu giọng nói biểu cảm từ BreezeBlue v2."
                                : lower.startsWith("tr")
                                  ? "Merhaba! Bu, BreezeBlue v2 tarafından oluşturulan doğal bir ses örneğidir."
                                  : "Hello! This is a live expressive voice sample from BreezeBlue v2.";

      return {
        id: liveVoice.voiceId,
        name: liveVoice.name || voiceId,
        provider: "breeze",
        languageCode: langCode,
        sampleText,
        previewUrl: liveVoice.previewUrl ?? undefined,
      };
    } catch {
      return null;
    }
  }

  return null;
}

/**
 * GET /api/voices/preview?voiceId=<id>
 *
 * Serves an authentic MP3 preview synthesized by the EXACT model & voiceId labeled
 * in the catalog—never a mismatched browser OS fallback voice.
 *
 * ALL previews (Google, MiMo, and BreezeBlue—including official catalog previewUrls)
 * are permanently cached in Cloudflare R2 (`tts/previews/v1/`) so every voice is
 * fetched or synthesized only ONCE across all visitors with zero wasted model quota.
 */
export async function GET(request: NextRequest) {
  const voiceId = request.nextUrl.searchParams.get("voiceId")?.trim();
  if (!voiceId) {
    return NextResponse.json(
      { error: "Missing voiceId parameter." },
      { status: 400 }
    );
  }

  const voice = await resolvePreviewTarget(voiceId);
  if (!voice) {
    return NextResponse.json(
      { error: `Unknown voiceId "${voiceId}".` },
      { status: 404 }
    );
  }

  const previewKey = buildPreviewR2Key(voice.id, voice.sampleText);

  // 1. ALWAYS check permanent Cloudflare R2 preview cache FIRST (0 API cost, instant)
  try {
    const cached = await getVoicePreviewFromR2(previewKey);
    if (cached && cached.body.byteLength > 0) {
      return new NextResponse(cached.body, {
        status: 200,
        headers: {
          "Content-Type": cached.contentType,
          "Cache-Control": "public, max-age=604800, s-maxage=2592000",
          "X-Preview-Cache": "HIT",
          "X-Preview-Voice": encodeURIComponent(voice.id),
        },
      });
    }
  } catch (err) {
    console.warn("[api/voices/preview] R2 read warning:", err);
  }

  // 2. If the voice carries an official HTTPS preview URL (e.g. BreezeBlue live catalog),
  //    download it ONCE and persist it permanently into Cloudflare R2 so future requests
  //    serve straight from R2 with zero external dependency or model calls.
  if (voice.previewUrl && /^https?:\/\//i.test(voice.previewUrl)) {
    try {
      const upstream = await fetch(voice.previewUrl);
      if (upstream.ok) {
        const audioBytes = await upstream.arrayBuffer();
        const contentType =
          upstream.headers.get("content-type") || "audio/mpeg";
        if (audioBytes.byteLength > 0) {
          try {
            await saveVoicePreviewToR2(
              previewKey,
              Buffer.from(audioBytes),
              contentType
            );
          } catch (saveErr) {
            console.warn(
              "[api/voices/preview] R2 save warning (upstream previewUrl):",
              saveErr
            );
          }

          return new NextResponse(audioBytes, {
            status: 200,
            headers: {
              "Content-Type": contentType,
              "Cache-Control": "public, max-age=604800, s-maxage=2592000",
              "X-Preview-Cache": "MISS-UPSTREAM",
              "X-Preview-Voice": encodeURIComponent(voice.id),
            },
          });
        }
      }
    } catch (proxyErr) {
      console.warn(
        `[api/voices/preview] Official previewUrl fetch failed for ${voice.id}, falling back to synthesis:`,
        proxyErr
      );
    }
  }

  // 3. Gentle IP rate limit on uncached preview synthesis
  const ip = getClientIp(request.headers);
  const allowed = await checkPreviewMissRateLimit(ip);
  if (!allowed) {
    return NextResponse.json(
      { error: "Too many uncached voice preview requests. Please wait a moment." },
      { status: 429 }
    );
  }

  // 4. Synthesize the authentic voice sample ONCE using the EXACT labeled provider & voiceId
  try {
    const ttsProvider = getTTSProvider(voice.provider);
    const result = await ttsProvider.synthesize({
      text: voice.sampleText,
      voiceId: voice.id,
      languageCode: voice.languageCode,
      outputFormat: "mp3",
      idempotencyKey: randomUUID(),
      extraParams: {
        speakingRate: 1.0,
        ...(voice.id === MIMO_VOICE_DESIGN_ID
          ? {
              instructions:
                "30岁左右的温暖电台主播男声，声线清晰富有磁性，自然从容，带轻微微笑感。",
            }
          : {}),
      },
    });

    // Persist permanently to R2 so all future visitors hear this exact sample instantly
    try {
      await saveVoicePreviewToR2(previewKey, result.audioBuffer, result.contentType);
    } catch (saveErr) {
      console.warn("[api/voices/preview] R2 save warning:", saveErr);
    }

    const arrayBuffer = result.audioBuffer.buffer.slice(
      result.audioBuffer.byteOffset,
      result.audioBuffer.byteOffset + result.audioBuffer.byteLength
    ) as ArrayBuffer;

    return new NextResponse(arrayBuffer, {
      status: 200,
      headers: {
        "Content-Type": result.contentType || "audio/mpeg",
        "Cache-Control": "public, max-age=604800, s-maxage=2592000",
        "X-Preview-Cache": "MISS",
        "X-Preview-Voice": encodeURIComponent(voice.id),
      },
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to synthesize voice preview.";
    console.error(`[api/voices/preview] Failed for ${voice.id}:`, message);
    notifyApiError({
      source: "/api/voices/preview",
      provider: voice.provider,
      voiceId: voice.id,
      statusCode: 502,
      error,
      metadata: {
        voiceName: voice.name,
        languageCode: voice.languageCode,
      },
    });
    return NextResponse.json(
      {
        error: `Preview unavailable for ${voice.name}: ${message}`,
        voiceId: voice.id,
      },
      { status: 502 }
    );
  }
}
