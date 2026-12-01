import type { TTSProviderName, UserTier } from "@/types/database";

export type VoiceLanguageGroup = "zh" | "en" | "ja" | "ko" | "eu";

export interface VoiceOption {
  id: string;
  name: string;
  nameZh?: string;
  provider: TTSProviderName;
  tier: UserTier;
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
