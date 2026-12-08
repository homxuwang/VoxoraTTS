import { BreezeBlueClient } from "@breeze.blue/sdk";
import { NextResponse } from "next/server";
import { notifyApiError } from "@/lib/alerts";
import { loadBreezeAccountPool } from "@/lib/tts/breeze";
import { loadOpenSourceNodePool } from "@/lib/tts/opensource";
import type { VoiceLanguageGroup, VoiceOption } from "@/lib/tts/types";
import { VOICE_CATALOG } from "@/lib/tts/voices";

let cachedDynamicBreezeVoices: {
  voices: VoiceOption[];
  fetchedAtMs: number;
} | null = null;

const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes

function inferLanguageGroup(code: string): VoiceLanguageGroup {
  const lower = code.toLowerCase();
  if (lower.startsWith("zh") || lower.startsWith("cmn") || lower.startsWith("yue")) {
    return "zh";
  }
  if (lower.startsWith("ja")) return "ja";
  if (lower.startsWith("ko")) return "ko";
  if (lower.startsWith("en")) return "en";
  if (
    lower.startsWith("ar") ||
    lower.startsWith("hi") ||
    lower.startsWith("id") ||
    lower.startsWith("vi") ||
    lower.startsWith("th") ||
    lower.startsWith("ms") ||
    lower.startsWith("bn") ||
    lower.startsWith("ta") ||
    lower.startsWith("te") ||
    lower.startsWith("ur") ||
    lower.startsWith("tl") ||
    lower.startsWith("he") ||
    lower.startsWith("fa")
  ) {
    return "global";
  }
  return "eu";
}

function formatLanguageLabels(code: string): { en: string; zh: string } {
  const lower = code.toLowerCase();
  if (lower.startsWith("zh-tw") || lower.startsWith("cmn-tw")) {
    return { en: "Chinese (Taiwan)", zh: "中文（台湾）" };
  }
  if (lower.startsWith("yue") || lower.startsWith("zh-hk")) {
    return { en: "Cantonese", zh: "粤语" };
  }
  if (lower.startsWith("zh") || lower.startsWith("cmn")) {
    return { en: "Chinese (Mandarin)", zh: "中文（普通话）" };
  }
  if (lower.startsWith("en-gb")) return { en: "English (UK)", zh: "英语（英国）" };
  if (lower.startsWith("en-au")) return { en: "English (AU)", zh: "英语（澳洲）" };
  if (lower.startsWith("en")) return { en: "English", zh: "英语" };
  if (lower.startsWith("ja")) return { en: "Japanese", zh: "日语" };
  if (lower.startsWith("ko")) return { en: "Korean", zh: "韩语" };
  if (lower.startsWith("fr")) return { en: "French", zh: "法语" };
  if (lower.startsWith("de")) return { en: "German", zh: "德语" };
  if (lower.startsWith("es")) return { en: "Spanish", zh: "西班牙语" };
  if (lower.startsWith("pt")) return { en: "Portuguese", zh: "葡萄牙语" };
  if (lower.startsWith("it")) return { en: "Italian", zh: "意大利语" };
  if (lower.startsWith("ru")) return { en: "Russian", zh: "俄语" };
  if (lower.startsWith("tr")) return { en: "Turkish", zh: "土耳其语" };
  if (lower.startsWith("nl")) return { en: "Dutch", zh: "荷兰语" };
  if (lower.startsWith("pl")) return { en: "Polish", zh: "波兰语" };
  if (lower.startsWith("ar")) return { en: "Arabic", zh: "阿拉伯语" };
  if (lower.startsWith("hi")) return { en: "Hindi", zh: "印地语" };
  if (lower.startsWith("id")) return { en: "Indonesian", zh: "印尼语" };
  if (lower.startsWith("vi")) return { en: "Vietnamese", zh: "越南语" };
  if (lower.startsWith("th")) return { en: "Thai", zh: "泰语" };
  return { en: code, zh: code };
}

function normalizeGender(raw: string | null | undefined): VoiceOption["gender"] {
  const lower = (raw ?? "").toLowerCase();
  if (lower.includes("female")) return "Female";
  if (lower.includes("male")) return "Male";
  return "Neutral";
}

async function fetchLiveBreezeVoices(): Promise<VoiceOption[]> {
  const apiKey = loadBreezeAccountPool()[0]?.value;
  if (!apiKey) return [];

  if (
    cachedDynamicBreezeVoices &&
    Date.now() - cachedDynamicBreezeVoices.fetchedAtMs < CACHE_TTL_MS
  ) {
    return cachedDynamicBreezeVoices.voices;
  }

  try {
    const client = new BreezeBlueClient({
      apiKey,
      baseUrl: process.env.BREEZE_API_BASE_URL || undefined,
      timeout: 10_000,
    });

    const queryAttempts = [
      { pageSize: 50, voiceType: "default" as const, sort: "trend" as const },
      { pageSize: 50, voiceType: "default" as const },
      { pageSize: 20 },
    ];

    let voicesList: Awaited<ReturnType<typeof client.voices.search>>["voices"] = [];
    let lastError: unknown = null;

    for (const query of queryAttempts) {
      try {
        const result = await client.voices.search(query);
        if (result.voices.length > 0) {
          voicesList = result.voices;
          break;
        }
      } catch (err) {
        lastError = err;
        console.warn("[api/voices] BreezeBlue search attempt failed:", query, err);
      }
    }

    if (voicesList.length === 0) {
      if (lastError) {
        console.error("[api/voices] All BreezeBlue search attempts failed:", lastError);
        notifyApiError({
          source: "/api/voices",
          provider: "breeze",
          severity: "warning",
          error: lastError,
          metadata: { note: "All live BreezeBlue voice catalog queries failed" },
        });
      }
      return [];
    }

    const mapped: VoiceOption[] = voicesList.map((v) => {
      const langCode = String(v.languageCode || "en");
      const langGroup = inferLanguageGroup(langCode);
      const labels = formatLanguageLabels(langCode);

      return {
        id: v.voiceId,
        name: v.name,
        provider: "breeze",
        tier: "pro",
        languageCode: langCode,
        languageGroup: langGroup,
        languageLabel: labels.en,
        languageLabelZh: labels.zh,
        accent: v.accent ? String(v.accent) : "Multilingual",
        gender: normalizeGender(v.gender ? String(v.gender) : null),
        engine: "BreezeBlue v2",
        description:
          v.description ||
          "Expressive BreezeBlue v2 voice supporting Voice Design instructions & Audio Tags.",
        tags: v.tags?.length ? v.tags.slice(0, 4) : ["Expressive", "BreezeBlue"],
        sampleText:
          langGroup === "zh"
            ? "你好，这是一段高表现力情感语音试听，支持自由控制语气与停顿。"
            : langGroup === "ja"
              ? "こんにちは。表現力豊かな音声合成のサンプルです。"
              : langGroup === "ko"
                ? "안녕하세요. 자연스럽고 생생한 감정 음성 합성 샘플입니다."
                : langCode.toLowerCase().startsWith("fr")
                  ? "Bonjour ! Voici un aperçu vocal expressif généré avec BreezeBlue v2."
                  : langCode.toLowerCase().startsWith("de")
                    ? "Hallo! Dies ist eine ausdrucksstarke Sprachprobe von BreezeBlue v2."
                    : langCode.toLowerCase().startsWith("es")
                      ? "¡Hola! Esta es una muestra de voz expresiva generada con BreezeBlue v2."
                      : langCode.toLowerCase().startsWith("pt")
                        ? "Olá! Esta é uma amostra de voz expressiva gerada com BreezeBlue v2."
                        : langCode.toLowerCase().startsWith("it")
                          ? "Ciao! Questo è un esempio vocale espressivo generato con BreezeBlue v2."
                          : langCode.toLowerCase().startsWith("ru")
                            ? "Здравствуйте! Это выразительный голосовой образец от BreezeBlue v2."
                            : langCode.toLowerCase().startsWith("ar")
                              ? "مرحباً! هذه عينة صوتية معبرة وطبيعية من BreezeBlue v2."
                              : langCode.toLowerCase().startsWith("hi")
                                ? "नमस्ते! यह BreezeBlue v2 का एक स्वाभाविक और भावपूर्ण वॉइस सैंपल है।"
                                : langCode.toLowerCase().startsWith("id")
                                  ? "Halo! Ini adalah contoh suara ekspresif dari BreezeBlue v2."
                                  : langCode.toLowerCase().startsWith("vi")
                                    ? "Xin chào! Đây là mẫu giọng nói biểu cảm từ BreezeBlue v2."
                                    : langCode.toLowerCase().startsWith("tr")
                                      ? "Merhaba! Bu, BreezeBlue v2 tarafından oluşturulan doğal bir ses örneğidir."
                                      : "Hello! This is a live expressive voice from the BreezeBlue v2 catalog.",
        previewUrl: v.previewUrl ?? undefined,
        supportsInstructions: true,
        supportsAudioTags: true,
      };
    });

    cachedDynamicBreezeVoices = {
      voices: mapped,
      fetchedAtMs: Date.now(),
    };
    return mapped;
  } catch (error) {
    console.error("[api/voices] Failed to fetch live BreezeBlue voices:", error);
    return [];
  }
}

export async function GET() {
  const dynamicBreeze = await fetchLiveBreezeVoices();
  const hasOpenSourceNodes = loadOpenSourceNodePool().length > 0;

  // 1. Drop unconfigured open-source voices so every voice shown in production can play real audio.
  // 2. When live BreezeBlue voices are available, replace placeholder `voc_breeze_*` entries with
  //    real BreezeBlue catalog voices (whose IDs, genders, languages, and previewUrls match 100%).
  const baseCatalog = VOICE_CATALOG.filter((v) => {
    if (v.provider === "opensource" && !v.browserLocal && !hasOpenSourceNodes) {
      return false;
    }
    if (v.provider === "breeze" && dynamicBreeze.length > 0) {
      return false;
    }
    return true;
  });

  const merged = [...baseCatalog, ...dynamicBreeze];

  return NextResponse.json(
    {
      voices: merged,
      liveBreezeCount: dynamicBreeze.length,
    },
    {
      headers: {
        "Cache-Control": "public, max-age=300",
      },
    }
  );
}
