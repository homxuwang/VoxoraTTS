import type { TTSProviderName } from "@/types/database";
import type { CostEstimate } from "./types";

/**
 * Matches CJK characters per BreezeBlue weighted billing specification:
 * - Han ideographs (Chinese characters / Kanji / Hanja)
 * - Kana (Hiragana & Katakana)
 * - Hangul (Korean syllables & Jamo)
 */
const CJK_CHAR_REGEX =
  /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u;

export const FREE_TIER_MAX_CHARS = 500;
export const PRO_TIER_MAX_CHARS = 5000;

/**
 * Normalizes input text for deterministic caching and consistent character counting.
 * Trims leading/trailing whitespace and collapses redundant internal whitespace.
 */
export function normalizeTTSText(text: string): string {
  return text.trim().replace(/\s+/g, " ");
}

/**
 * Computes exact BreezeBlue weighted billing units & user credits.
 * - CJK characters (Han ideographs, kana, Hangul) = 2 billable units each
 * - All other characters (Latin, digits, spaces, punctuation, emoji) = 1 billable unit each
 * - credits = Math.ceil(billable_units / 10)
 *
 * Iterates over Unicode code points (`for...of`) so emoji and astral CJK
 * characters are counted accurately as single characters.
 */
export function estimateBreezeCost(text: string): CostEstimate {
  const normalized = normalizeTTSText(text);
  let charCount = 0;
  let cjkCount = 0;
  let otherCount = 0;

  for (const ch of normalized) {
    charCount += 1;
    if (CJK_CHAR_REGEX.test(ch)) {
      cjkCount += 1;
    } else {
      otherCount += 1;
    }
  }

  const billableUnits = cjkCount * 2 + otherCount;
  const credits = billableUnits === 0 ? 0 : Math.ceil(billableUnits / 10);

  return {
    charCount,
    cjkCount,
    otherCount,
    billableUnits,
    credits,
  };
}

/**
 * Estimates cost for Google Cloud TTS (Free Tier).
 * Always costs 0 user credits; character count is still computed accurately.
 */
export function estimateGoogleCost(text: string): CostEstimate {
  const normalized = normalizeTTSText(text);
  let charCount = 0;
  let cjkCount = 0;
  let otherCount = 0;

  for (const ch of normalized) {
    charCount += 1;
    if (CJK_CHAR_REGEX.test(ch)) {
      cjkCount += 1;
    } else {
      otherCount += 1;
    }
  }

  return {
    charCount,
    cjkCount,
    otherCount,
    billableUnits: charCount,
    credits: 0,
  };
}

export function estimateProviderCost(
  provider: TTSProviderName,
  text: string
): CostEstimate {
  return provider === "google"
    ? estimateGoogleCost(text)
    : estimateBreezeCost(text);
}
