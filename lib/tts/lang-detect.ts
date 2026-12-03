import { isFreeProvider } from "./billing";
import type { VoiceLanguageGroup, VoiceOption } from "./types";
import { getVoiceFreeChannel } from "./voices";

export interface DetectedLanguage {
  group: VoiceLanguageGroup;
  labelZh: string;
  labelEn: string;
}

const HAN_REGEX = /\p{Script=Han}/gu;
const KANA_REGEX = /[\p{Script=Hiragana}\p{Script=Katakana}]/gu;
const HANGUL_REGEX = /\p{Script=Hangul}/gu;
const LATIN_REGEX = /[A-Za-z]/g;
const EU_DIACRITIC_REGEX = /[àâçéèêëîïôûùüÿñáíóúäöß¿¡]/gi;

/**
 * Lightweight, zero-dependency Unicode script detector for TTS text.
 * Designed specifically for mixed-language scripts (e.g. Chinese + English tech terms)
 * so it only flags clear language mismatches without jittering on short words.
 */
export function detectTextLanguage(text: string): DetectedLanguage | null {
  // Strip inline audio tags like (laughs) or [叹气] and URLs before counting script ratios
  const cleaned = text
    .replace(/\[[^\]]+\]/g, " ")
    .replace(/\((?:laughs|chuckles|giggles|crying|sobs|whimpers|groans|moans|sighs|gasps|inhales|exhales|breathing heavily|whispers|shouts|screams|singing|humming|stutters|pause|clears throat|coughs|sniffs|yawns|sneezes|hiccups|grunts|scoffs|snorts)\)/gi, " ")
    .replace(/https?:\/\/\S+/gi, " ")
    .trim();

  if (cleaned.length < 4) return null;

  const hangul = cleaned.match(HANGUL_REGEX)?.length ?? 0;
  const kana = cleaned.match(KANA_REGEX)?.length ?? 0;
  const han = cleaned.match(HAN_REGEX)?.length ?? 0;
  const latin = cleaned.match(LATIN_REGEX)?.length ?? 0;
  const euDiacritics = cleaned.match(EU_DIACRITIC_REGEX)?.length ?? 0;

  const totalLetters = hangul + kana + han + latin;
  if (totalLetters < 4) return null;

  // 1. Korean (Hangul)
  if (hangul >= 2 && hangul / totalLetters >= 0.2) {
    return { group: "ko", labelZh: "韩语", labelEn: "Korean" };
  }

  // 2. Japanese (Kana + Kanji)
  if (kana >= 2 && (kana + han) / totalLetters >= 0.25) {
    return { group: "ja", labelZh: "日语", labelEn: "Japanese" };
  }

  // 3. Chinese (Mandarin / Cantonese / Taiwan — favors Chinese on mixed ZH+EN tech scripts)
  if (han >= 2 && (han / totalLetters >= 0.18 || han >= 6)) {
    return { group: "zh", labelZh: "中文", labelEn: "Chinese" };
  }

  // 4. Pure Latin script (English / EU) — only suggest English if no European diacritics
  // and total Latin text is substantial enough to be a phrase/sentence.
  if (latin >= 6 && han === 0 && kana === 0 && hangul === 0) {
    if (euDiacritics >= 1) {
      return { group: "eu", labelZh: "欧洲语种（法/德/西）", labelEn: "European (FR/DE/ES)" };
    }
    return { group: "en", labelZh: "英语", labelEn: "English" };
  }

  return null;
}

/**
 * Finds the closest style-matched voice for a target language group.
 * - Returns null for unified multilingual paid models (`mimo` / `breeze`) which handle mixed languages natively.
 * - Returns null if the current voice already matches the detected language (or both are Latin-script EU/EN).
 * - Prioritizes:
 *   1. Exact same Chirp 3: HD persona name (e.g. `en-US-Chirp3-HD-Aoede` -> `cmn-CN-Chirp3-HD-Aoede`)
 *   2. Same free channel (`basic` vs `massive`) & provider (`google` / `opensource`)
 *   3. Same engine (`Google Chirp 3: HD`, `Google Neural2`, `Google Wavenet`, `Open-Source TTS`)
 *   4. Same gender + overlapping style tags
 */
export function findStyleMatchedVoice(
  currentVoice: VoiceOption,
  detected: DetectedLanguage,
  allVoices: VoiceOption[]
): VoiceOption | null {
  // Paid models (MiMo-V2.5-TTS & BreezeBlue v2) are multilingual and don't need voice switching
  if (!isFreeProvider(currentVoice.provider)) {
    return null;
  }

  // Already matching language group
  if (currentVoice.languageGroup === detected.group) {
    return null;
  }

  // Don't nag if user intentionally picked French/German/Spanish and typed plain ASCII words
  if (currentVoice.languageGroup === "eu" && detected.group === "en") {
    return null;
  }

  const currentChannel = getVoiceFreeChannel(currentVoice);
  const freeCandidates = allVoices.filter(
    (v) => isFreeProvider(v.provider) && v.languageGroup === detected.group
  );

  if (freeCandidates.length === 0) {
    return null;
  }

  // Extract Chirp 3 HD persona suffix if present (e.g. "Aoede", "Kore", "Charon", "Puck")
  const chirpPersonaMatch = currentVoice.id.match(/-Chirp3-HD-([A-Za-z]+)$/);
  const currentPersona = chirpPersonaMatch?.[1]?.toLowerCase() ?? null;
  const currentTags = new Set(currentVoice.tags.map((t) => t.toLowerCase()));

  let bestVoice: VoiceOption | null = null;
  let bestScore = -1;

  for (const candidate of freeCandidates) {
    let score = 0;

    // 1. Exact Chirp 3 HD persona match (highest priority — same voice identity across languages!)
    if (currentPersona) {
      const candPersona = candidate.id
        .match(/-Chirp3-HD-([A-Za-z]+)$/)?.[1]
        ?.toLowerCase();
      if (candPersona && candPersona === currentPersona) {
        score += 40;
      }
    }

    // 2. Same free channel (Basic vs Massive)
    if (getVoiceFreeChannel(candidate) === currentChannel) {
      score += 20;
    }

    // 3. Same provider (google vs opensource)
    if (candidate.provider === currentVoice.provider) {
      score += 12;
    }

    // 4. Same engine family (Chirp 3 HD / Neural2 / WaveNet / Standard / Kokoro)
    if (candidate.engine === currentVoice.engine) {
      score += 10;
    }

    // 5. Same gender
    if (candidate.gender === currentVoice.gender) {
      score += 6;
    }

    // 6. Overlapping style tags
    for (const tag of candidate.tags) {
      if (currentTags.has(tag.toLowerCase())) {
        score += 2;
      }
    }

    if (score > bestScore) {
      bestScore = score;
      bestVoice = candidate;
    }
  }

  return bestVoice;
}
