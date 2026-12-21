import type { TTSProviderName } from "@/types/database";

/**
 * Real upstream cost model for the dubbing pilot (generation cost per order).
 *
 * Even when a provider is on a free quota for the SaaS, the pilot records the
 * *list-price* marginal cost so the unit economics stay honest once volume
 * exceeds the free tier.
 *
 * Override any value with `DUBBING_COST_CNY_PER_MCHAR_JSON`, e.g.
 * `{"chirp3":216,"neural2":115,"mimo":80,"translate":144}` (CNY per 1M characters),
 * and the FX rate with `DUBBING_USD_CNY_RATE` (default 7.2).
 */
export type DubbingCostBucket =
  | "chirp3"
  | "neural2"
  | "wavenet"
  | "standard"
  | "mimo"
  | "breeze"
  | "opensource"
  | "translate";

/** USD list prices per 1M characters (Google Cloud public pricing). */
const DEFAULT_USD_PER_MCHAR: Record<DubbingCostBucket, number> = {
  chirp3: 30,
  neural2: 16,
  wavenet: 16,
  standard: 4,
  // Not publicly listed per-char; conservative placeholders — set real numbers via env.
  mimo: 15,
  breeze: 30,
  opensource: 0,
  translate: 20,
};

function getUsdCnyRate(): number {
  const parsed = Number.parseFloat(process.env.DUBBING_USD_CNY_RATE ?? "");
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 7.2;
}

function getOverrides(): Partial<Record<DubbingCostBucket, number>> {
  const raw = process.env.DUBBING_COST_CNY_PER_MCHAR_JSON?.trim();
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const out: Partial<Record<DubbingCostBucket, number>> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof v === "number" && Number.isFinite(v) && v >= 0) {
        out[k as DubbingCostBucket] = v;
      }
    }
    return out;
  } catch {
    return {};
  }
}

export function getCnyPerMillionChars(bucket: DubbingCostBucket): number {
  const override = getOverrides()[bucket];
  if (typeof override === "number") return override;
  return DEFAULT_USD_PER_MCHAR[bucket] * getUsdCnyRate();
}

export function resolveCostBucket(
  provider: TTSProviderName,
  voiceId: string
): DubbingCostBucket {
  if (provider === "mimo") return "mimo";
  if (provider === "breeze") return "breeze";
  if (provider === "opensource") return "opensource";
  if (/Chirp3/i.test(voiceId)) return "chirp3";
  if (/Neural2/i.test(voiceId)) return "neural2";
  if (/Wavenet/i.test(voiceId)) return "wavenet";
  return "standard";
}

/** Rounded to 4 decimals (fen-level precision is too coarse for single clips). */
export function computeCharCostCny(bucket: DubbingCostBucket, charCount: number): number {
  const cost = (Math.max(0, charCount) / 1_000_000) * getCnyPerMillionChars(bucket);
  return Math.round(cost * 10_000) / 10_000;
}
