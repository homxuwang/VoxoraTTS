import type { TTSProviderName } from "@/types/database";
import type { VoiceOption } from "./types";

/**
 * Curated voice catalog for VoxoraTTS's Dual-Engine Architecture.
 * - Free Tier: Google Cloud TTS Standard & Neural2 (English & Chinese)
 * - Pro Tier: BreezeBlue Expressive Voices (supports Voice Design instructions & Audio Tags)
 *
 * Preview audio URLs can point to pre-cached R2 CDN assets (configured via
 * NEXT_PUBLIC_R2_PUBLIC_URL) or static /audio/previews/* files.
 */
export const VOICE_CATALOG: VoiceOption[] = [
  // =========================================================================
  // FREE TIER — Google Cloud TTS (Standard & Neural2)
  // =========================================================================
  {
    id: "en-US-Neural2-F",
    name: "Aria (Neural2)",
    provider: "google",
    tier: "free",
    languageCode: "en-US",
    languageLabel: "English (US)",
    accent: "American",
    gender: "Female",
    engine: "Google Neural2",
    description: "Clear, warm American female voice suited for articles and explainers.",
    tags: ["Natural", "Narration", "Clear"],
    sampleText: "Welcome to Voxora. Convert your scripts into crisp, natural audio in seconds.",
  },
  {
    id: "en-US-Neural2-D",
    name: "Marcus (Neural2)",
    provider: "google",
    tier: "free",
    languageCode: "en-US",
    languageLabel: "English (US)",
    accent: "American",
    gender: "Male",
    engine: "Google Neural2",
    description: "Balanced, authoritative baritone voice for tutorials and documentation.",
    tags: ["Tutorial", "Broadcast", "Steady"],
    sampleText: "Clear pronunciation and steady pacing make technical narration effortless to follow.",
  },
  {
    id: "en-US-Standard-C",
    name: "Clara (Standard)",
    provider: "google",
    tier: "free",
    languageCode: "en-US",
    languageLabel: "English (US)",
    accent: "American",
    gender: "Female",
    engine: "Google Standard",
    description: "Fast, lightweight Standard voice for quick drafts and high-volume previews.",
    tags: ["Fast", "Drafts", "Standard"],
    sampleText: "Standard voices provide instant speech synthesis for everyday productivity.",
  },
  {
    id: "en-GB-Neural2-A",
    name: "Eleanor (Neural2)",
    provider: "google",
    tier: "free",
    languageCode: "en-GB",
    languageLabel: "English (UK)",
    accent: "British",
    gender: "Female",
    engine: "Google Neural2",
    description: "Refined British accent with crisp articulation for podcasts and audiobooks.",
    tags: ["British", "Editorial", "Crisp"],
    sampleText: "Good evening. Here is your curated briefing, narrated with British clarity.",
  },
  {
    id: "cmn-CN-Standard-A",
    name: "Xiaoyun (Standard)",
    provider: "google",
    tier: "free",
    languageCode: "cmn-CN",
    languageLabel: "Chinese (Mandarin)",
    accent: "Mainland",
    gender: "Female",
    engine: "Google Standard",
    description: "Standard Mandarin Chinese female voice with accurate tonal clarity.",
    tags: ["Mandarin", "Clear", "Standard"],
    sampleText: "欢迎使用 Voxora 语音合成服务，让每一段文字都能清晰自然地发声。",
  },
  {
    id: "cmn-CN-Standard-B",
    name: "Zhiyuan (Standard)",
    provider: "google",
    tier: "free",
    languageCode: "cmn-CN",
    languageLabel: "Chinese (Mandarin)",
    accent: "Mainland",
    gender: "Male",
    engine: "Google Standard",
    description: "Composed Mandarin male narrator ideal for news summaries and educational videos.",
    tags: ["Mandarin", "News", "Composed"],
    sampleText: "双引擎语音架构兼顾免费高速体验与专业级情感表达。",
  },
  {
    id: "cmn-TW-Standard-A",
    name: "Yating (Standard)",
    provider: "google",
    tier: "free",
    languageCode: "cmn-TW",
    languageLabel: "Chinese (Taiwan)",
    accent: "Taiwan",
    gender: "Female",
    engine: "Google Standard",
    description: "Soft, approachable Traditional Mandarin voice with natural conversational cadence.",
    tags: ["Taiwan", "Conversational", "Warm"],
    sampleText: "您好，這是一段中文語音試聽，展現自然柔和的語調與節奏。",
  },

  // =========================================================================
  // PRO TIER — BreezeBlue Expressive Voices (Voice Design + Audio Tags)
  // =========================================================================
  {
    id: "voc_xeh3w54cqvnp",
    name: "Elena Studio",
    provider: "breeze",
    tier: "pro",
    languageCode: "en-US",
    languageLabel: "English / Multilingual",
    accent: "American",
    gender: "Female",
    engine: "BreezeBlue v2",
    description: "Cinema-grade expressive narrator supporting audio tags like [laughs] and [whispers].",
    tags: ["Expressive", "Audio Tags", "Storytelling"],
    sampleText: "Wait—did you just hear that? [whispers] That wasn't recorded in a studio. It was synthesized live.",
    supportsInstructions: true,
    supportsAudioTags: true,
  },
  {
    id: "voc_breeze_atlas_pro",
    name: "Atlas Documentary",
    provider: "breeze",
    tier: "pro",
    languageCode: "en-US",
    languageLabel: "English / Multilingual",
    accent: "Transatlantic",
    gender: "Male",
    engine: "BreezeBlue v2",
    description: "Deep, resonant storytelling voice with nuanced breathing and dynamic pacing.",
    tags: ["Documentary", "Deep", "Audiobook"],
    sampleText: "Beneath the surface of the ocean lies a world untouched by sunlight, pulsing with quiet energy.",
    supportsInstructions: true,
    supportsAudioTags: true,
  },
  {
    id: "voc_breeze_nova_host",
    name: "Nova Podcast",
    provider: "breeze",
    tier: "pro",
    languageCode: "en-GB",
    languageLabel: "English (UK) / Multilingual",
    accent: "British",
    gender: "Female",
    engine: "BreezeBlue v2",
    description: "Energetic, conversational podcast host voice tuned for natural banter and enthusiasm.",
    tags: ["Podcast", "Energetic", "Conversational"],
    sampleText: "[laughs] Honestly, I didn't expect the dual-engine latency to feel this snappy—let's dive right in!",
    supportsInstructions: true,
    supportsAudioTags: true,
  },
  {
    id: "voc_breeze_linxi_zh",
    name: "Linxi Expressive",
    provider: "breeze",
    tier: "pro",
    languageCode: "zh-CN",
    languageLabel: "Chinese / Bilingual",
    accent: "Mandarin",
    gender: "Female",
    engine: "BreezeBlue v2",
    description: "Ultra-natural Chinese & English bilingual voice with rich emotional inflection.",
    tags: ["Bilingual", "Emotional", "Mandarin"],
    sampleText: "夜色渐深，窗外的雨声轻轻敲打着玻璃。[sighs] 这一刻，故事才刚刚开始。",
    supportsInstructions: true,
    supportsAudioTags: true,
  },
  {
    id: "voc_breeze_shenzhou_zh",
    name: "Chenyu Cinema",
    provider: "breeze",
    tier: "pro",
    languageCode: "zh-CN",
    languageLabel: "Chinese / Bilingual",
    accent: "Mandarin",
    gender: "Male",
    engine: "BreezeBlue v2",
    description: "Dramatic, magnetic Mandarin male voice crafted for trailers, audiobooks, and games.",
    tags: ["Cinematic", "Character", "Voice Design"],
    sampleText: "穿过漫长的星际航道，我们终于听见了来自彼岸的第一道回响。",
    supportsInstructions: true,
    supportsAudioTags: true,
  },
];

export const AUDIO_TAG_PRESETS = [
  { tag: "[laughs]", label: "Laughs" },
  { tag: "[whispers]", label: "Whispers" },
  { tag: "[sighs]", label: "Sighs" },
  { tag: "[chuckles]", label: "Chuckles" },
  { tag: "[excited]", label: "Excited" },
  { tag: "[pause]", label: "Pause" },
] as const;

export function getVoiceById(voiceId: string): VoiceOption | undefined {
  return VOICE_CATALOG.find((v) => v.id === voiceId);
}

export function getVoicesByProvider(provider: TTSProviderName): VoiceOption[] {
  return VOICE_CATALOG.filter((v) => v.provider === provider);
}

export function getDefaultVoiceForProvider(
  provider: TTSProviderName
): VoiceOption {
  const match = VOICE_CATALOG.find((v) => v.provider === provider);
  if (!match) {
    throw new Error(`No default voice configured for provider: ${provider}`);
  }
  return match;
}
