import { BreezeBlueClient } from "@breeze.blue/sdk";
import { NextResponse } from "next/server";
import { loadBreezeAccountPool } from "@/lib/tts/breeze";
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
  return "eu";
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

    const result = await client.voices.search({
      pageSize: 50,
      sort: "trend",
    });

    const mapped: VoiceOption[] = result.voices.map((v) => {
      const langCode = String(v.languageCode || "en-US");
      return {
        id: v.voiceId,
        name: v.name,
        provider: "breeze",
        tier: "pro",
        languageCode: langCode,
        languageGroup: inferLanguageGroup(langCode),
        languageLabel: langCode,
        accent: v.accent ? String(v.accent) : "Multilingual",
        gender: normalizeGender(v.gender ? String(v.gender) : null),
        engine: "BreezeBlue v2",
        description:
          v.description ||
          "Expressive BreezeBlue v2 voice supporting Voice Design instructions & Audio Tags.",
        tags: v.tags?.length ? v.tags.slice(0, 4) : ["Expressive", "BreezeBlue"],
        sampleText:
          inferLanguageGroup(langCode) === "zh"
            ? "你好，这是一段高表现力情感语音试听，支持自由控制语气与停顿。"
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
  const seen = new Set(VOICE_CATALOG.map((v) => v.id));
  const merged = [
    ...VOICE_CATALOG,
    ...dynamicBreeze.filter((v) => !seen.has(v.id)),
  ];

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
