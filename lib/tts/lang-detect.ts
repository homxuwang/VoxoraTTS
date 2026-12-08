import { isFreeProvider } from "./billing";
import type { VoiceLanguageGroup, VoiceOption } from "./types";
import { getVoiceFreeChannel } from "./voices";

export interface DetectedLanguage {
  group: VoiceLanguageGroup;
  labelZh: string;
  labelEn: string;
  /** Optional ISO-639-1 prefix (e.g. "ar", "hi", "ru", "vi") for exact voice matching */
  localePrefix?: string;
}

const HAN_REGEX = /\p{Script=Han}/gu;
const KANA_REGEX = /[\p{Script=Hiragana}\p{Script=Katakana}]/gu;
const HANGUL_REGEX = /\p{Script=Hangul}/gu;
const ARABIC_REGEX = /\p{Script=Arabic}/gu;
const DEVANAGARI_REGEX = /\p{Script=Devanagari}/gu;
const CYRILLIC_REGEX = /\p{Script=Cyrillic}/gu;
const LATIN_REGEX = /[A-Za-z]/g;
const VIETNAMESE_REGEX = /[ăâđêôơưàáảãạằắẳẵặầấẩẫậèéẻẽẹềếểễệìíỉĩịòóỏõọồốổỗộờớởỡợùúủũụừứửữựỳýỷỹỵ]/gi;
const EU_DIACRITIC_REGEX = /[àâçéèêëîïôûùüÿñáíóúäöß¿¡ãõçğış]/gi;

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
  const arabic = cleaned.match(ARABIC_REGEX)?.length ?? 0;
  const devanagari = cleaned.match(DEVANAGARI_REGEX)?.length ?? 0;
  const cyrillic = cleaned.match(CYRILLIC_REGEX)?.length ?? 0;
  const latin = cleaned.match(LATIN_REGEX)?.length ?? 0;
  const vietnamese = cleaned.match(VIETNAMESE_REGEX)?.length ?? 0;
  const euDiacritics = cleaned.match(EU_DIACRITIC_REGEX)?.length ?? 0;

  const totalLetters =
    hangul + kana + han + arabic + devanagari + cyrillic + latin;
  if (totalLetters < 4) return null;

  // 1. Arabic
  if (arabic >= 3 && arabic / totalLetters >= 0.25) {
    return { group: "global", labelZh: "阿拉伯语", labelEn: "Arabic", localePrefix: "ar" };
  }

  // 2. Hindi (Devanagari)
  if (devanagari >= 3 && devanagari / totalLetters >= 0.25) {
    return { group: "global", labelZh: "印地语", labelEn: "Hindi", localePrefix: "hi" };
  }

  // 3. Russian (Cyrillic)
  if (cyrillic >= 3 && cyrillic / totalLetters >= 0.25) {
    return { group: "eu", labelZh: "俄语", labelEn: "Russian", localePrefix: "ru" };
  }

  // 4. Korean (Hangul)
  if (hangul >= 2 && hangul / totalLetters >= 0.2) {
    return { group: "ko", labelZh: "韩语", labelEn: "Korean", localePrefix: "ko" };
  }

  // 5. Japanese (Kana + Kanji)
  if (kana >= 2 && (kana + han) / totalLetters >= 0.25) {
    return { group: "ja", labelZh: "日语", labelEn: "Japanese", localePrefix: "ja" };
  }

  // 6. Chinese (Mandarin / Cantonese / Taiwan — favors Chinese on mixed ZH+EN tech scripts)
  if (han >= 2 && (han / totalLetters >= 0.18 || han >= 6)) {
    return { group: "zh", labelZh: "中文", labelEn: "Chinese" };
  }

  // 7. Pure Latin script (Vietnamese / EU / English)
  if (latin >= 6 && han === 0 && kana === 0 && hangul === 0) {
    if (vietnamese >= 3 && /[ăđơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỵỷỹ]/i.test(cleaned)) {
      return { group: "global", labelZh: "越南语", labelEn: "Vietnamese", localePrefix: "vi" };
    }
    if (euDiacritics >= 1) {
      return {
        group: "eu",
        labelZh: "欧洲语种（法/德/西/葡/意/土）",
        labelEn: "European (FR/DE/ES/PT/IT/TR)",
      };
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
 *   2. Exact locale prefix when detected (e.g. `ar`, `hi`, `ru`, `vi`)
 *   3. Same free channel (`basic` vs `massive` vs `local`) & provider (`google` / `opensource`)
 *   4. Same engine (`Google Chirp 3: HD`, `Google Neural2`, `Google Wavenet`, `Open-Source TTS`)
 *   5. Same gender + overlapping style tags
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

  // Already matching language group (and locale prefix if specified)
  if (
    currentVoice.languageGroup === detected.group &&
    (!detected.localePrefix ||
      currentVoice.languageCode.toLowerCase().startsWith(detected.localePrefix))
  ) {
    return null;
  }

  // Don't nag if user intentionally picked a Latin-script EU/global voice (e.g. French/Indonesian) and typed plain ASCII words
  if (
    (currentVoice.languageGroup === "eu" || currentVoice.languageGroup === "global") &&
    detected.group === "en"
  ) {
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

    // 0. Exact locale prefix match (e.g., Arabic -> ar-XA, Hindi -> hi-IN, Russian -> ru-RU)
    if (
      detected.localePrefix &&
      candidate.languageCode.toLowerCase().startsWith(detected.localePrefix)
    ) {
      score += 50;
    }

    // 1. Exact Chirp 3 HD persona match (highest style priority — same voice identity across languages!)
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
