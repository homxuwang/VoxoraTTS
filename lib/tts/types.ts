import type { TTSProviderName, UserTier } from "@/types/database";

export type VoiceLanguageGroup = "zh" | "en" | "ja" | "ko" | "eu" | "global";

/**
 * Free-tier sub-channels:
 * - "basic": Google Cloud Chirp 3: HD / Neural2 (1M free chars/mo each, natural HD quality, 500 chars/req)
 * - "massive": Google Cloud WaveNet / Standard (4M free chars/mo each) + Open-Source TTS (800 chars/req, high-volume fallback)
 * - "local": Browser-local Kokoro-82M WASM/ONNX (runs 100% on-device, 0 server cost, up to 3,000 chars/req)
 */
export type FreeTierChannel = "basic" | "massive" | "local";

export interface VoiceOption {
  id: string;
  name: string;
  nameZh?: string;
  provider: TTSProviderName;
  tier: UserTier;
  freeChannel?: FreeTierChannel;
  /** Runs 100% client-side in a browser Web Worker (e.g. Kokoro-82M or Supertonic 3 ONNX) */
  browserLocal?: boolean;
  /** Selects which browser-local ONNX Web Worker executes this voice */
  browserEngine?: "kokoro" | "supertonic";
  /** Preset voice style file name for Supertonic 3 (e.g. "F1".."F5", "M1".."M5") */
  supertonicStyle?: string;
  /** Default Supertonic 3 ISO-639-1 language tag (e.g. "ko", "ja", "en", or "auto") */
  supertonicLang?: string;
  languageCode: string;
  languageGroup: VoiceLanguageGroup;
  languageLabel: string;
  languageLabelZh?: string;
  accent: string;
  gender: "Female" | "Male" | "Neutral";
  engine: string;
  description: string;
  descriptionZh?: string;
  tags: string[];
  tagsZh?: string[];
  sampleText: string;
  /** Optional static pre-cached preview URL in R2 or /public */
  previewUrl?: string;
  supportsInstructions?: boolean;
  supportsAudioTags?: boolean;
}

export interface CostEstimate {
  charCount: number;
  cjkCount: number;
  otherCount: number;
  billableUnits: number;
  credits: number;
}

export interface SynthesizeExtraParams {
  speakingRate?: number;
  pitch?: number;
  volume?: number;
  guidanceScale?: number;
  instructions?: string;
  modelId?: string;
}

export interface SynthesizeRequest {
  text: string;
  voiceId: string;
  languageCode?: string;
  outputFormat?: "mp3";
  idempotencyKey: string;
  extraParams?: SynthesizeExtraParams;
}

export interface SynthesizeResult {
  audioBuffer: Buffer;
  contentType: string;
  provider: TTSProviderName;
  voiceId: string;
  charCount: number;
  billableUnits: number;
  creditsCost: number;
  upstreamJobId?: string | null;
}

export interface TTSProvider {
  readonly name: TTSProviderName;
  readonly tier: UserTier;
  readonly maxCharacters: number;
  estimateCost(text: string): CostEstimate;
  synthesize(request: SynthesizeRequest): Promise<SynthesizeResult>;
}
