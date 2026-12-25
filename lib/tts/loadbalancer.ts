import { notifyApiError } from "@/lib/alerts";
import {
  getAccountUsageMap,
  markAccountCooldown,
  recordAccountUsage,
} from "@/lib/db/d1";

export interface BalancedAccount {
  id: string;
}

/**
 * Error thrown by an upstream provider for client/input rejections (e.g. HTTP 400
 * INVALID_ARGUMENT) that are unrelated to account health or quota.
 * `runWithBalancedAccounts` immediately rethrows these without putting the account
 * into cooldown or failing over to other accounts.
 */
export class NonRetryableProviderError extends Error {
  readonly nonRetryable = true;
  readonly statusCode?: number;

  constructor(message: string, statusCode?: number) {
    super(message);
    this.name = "NonRetryableProviderError";
    this.statusCode = statusCode;
  }
}

export function isNonRetryableProviderError(err: unknown): boolean {
  return (
    err instanceof NonRetryableProviderError ||
    (typeof err === "object" &&
      err !== null &&
      "nonRetryable" in err &&
      (err as { nonRetryable?: unknown }).nonRetryable === true)
  );
}

/**
 * In-memory fallback counters when Cloudflare D1 is unavailable (e.g. local dev without D1).
 */
const memoryChars = new Map<string, number>();
const memoryCooldown = new Map<string, number>();

const DEFAULT_COOLDOWN_MS = 5 * 60_000; // 5 minutes on 429 / quota / auth failure

function memKey(provider: string, bucket: string, accountId: string): string {
  return `${provider}:${bucket}:${accountId}`;
}

/**
 * Orders a pool of accounts so traffic is distributed evenly by **least monthly
 * characters used** (backed by globally consistent Cloudflare D1, with in-memory
 * fallback). Accounts currently in failover cooldown are pushed to the back.
 */
export async function orderAccountsByLeastUsage<T extends BalancedAccount>(
  provider: string,
  bucket: string,
  accounts: T[]
): Promise<T[]> {
  if (accounts.length <= 1) return [...accounts];

  const now = Date.now();
  const d1Usage = await getAccountUsageMap(provider, bucket);

  // Add tiny random jitter for equal ties so concurrent cold-start requests spread evenly
  const scored = accounts.map((account) => {
    const row = d1Usage.get(account.id);
    const key = memKey(provider, bucket, account.id);
    const charsUsed = row ? row.chars_used : (memoryChars.get(key) ?? 0);
    const cooldownUntil = Math.max(
      row?.cooldown_until ?? 0,
      memoryCooldown.get(key) ?? 0
    );
    const inCooldown = cooldownUntil > now;
    return {
      account,
      charsUsed,
      inCooldown,
      tieBreaker: Math.random(),
    };
  });

  scored.sort((a, b) => {
    if (a.inCooldown !== b.inCooldown) {
      return a.inCooldown ? 1 : -1;
    }
    if (a.charsUsed !== b.charsUsed) {
      return a.charsUsed - b.charsUsed;
    }
    return a.tieBreaker - b.tieBreaker;
  });

  return scored.map((s) => s.account);
}

/**
 * Runs an upstream TTS call across a pool of accounts using least-character-used
 * balancing and automatic failover across accounts on error.
 */
export async function runWithBalancedAccounts<TAccount extends BalancedAccount, TResult>(params: {
  provider: string;
  bucket: string;
  accounts: TAccount[];
  charCount: number;
  cooldownMs?: number;
  execute: (account: TAccount) => Promise<TResult>;
}): Promise<{ result: TResult; account: TAccount }> {
  const {
    provider,
    bucket,
    accounts,
    charCount,
    cooldownMs = DEFAULT_COOLDOWN_MS,
    execute,
  } = params;

  if (accounts.length === 0) {
    throw new Error(`No accounts configured for provider "${provider}".`);
  }

  const ordered = await orderAccountsByLeastUsage(provider, bucket, accounts);
  let lastError: unknown = null;

  for (const account of ordered) {
    try {
      const result = await execute(account);

      // Update in-memory + D1 monthly character counters (best-effort)
      const key = memKey(provider, bucket, account.id);
      memoryChars.set(key, (memoryChars.get(key) ?? 0) + charCount);
      memoryCooldown.delete(key);
      await recordAccountUsage(provider, bucket, account.id, charCount);

      return { result, account };
    } catch (err) {
      if (isNonRetryableProviderError(err)) {
        throw err;
      }

      lastError = err;
      const errMsg = err instanceof Error ? err.message : String(err);

      // Put failed account into brief cooldown and immediately fail over to next account
      const until = Date.now() + cooldownMs;
      const key = memKey(provider, bucket, account.id);
      memoryCooldown.set(key, until);
      await markAccountCooldown(provider, bucket, account.id, until, errMsg);

      console.warn(
        `[loadbalancer] ${provider}/${bucket} account "${account.id}" failed (${errMsg.slice(0, 160)}); failing over if another account is available.`
      );

      if (ordered.length > 1) {
        notifyApiError({
          source: "loadbalancer/failover",
          provider,
          severity: "warning",
          accountId: account.id,
          error: err,
          metadata: { bucket, totalAccounts: ordered.length },
        });
      }
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error(`All configured accounts failed for provider "${provider}".`);
}

/**
 * Parses a multi-value environment pool from either:
 * 1. Comma/newline-separated plural env var (e.g. MIMO_API_KEYS="sk-1,sk-2,sk-3")
 * 2. Numbered env vars (e.g. MIMO_API_KEY_1, MIMO_API_KEY_2, MIMO_API_KEY_3)
 * 3. Legacy single env var (e.g. MIMO_API_KEY)
 */
function sanitizeApiKey(raw: string | undefined): string {
  if (!raw) return "";
  let val = raw.trim();
  if (
    (val.startsWith('"') && val.endsWith('"')) ||
    (val.startsWith("'") && val.endsWith("'"))
  ) {
    val = val.slice(1, -1).trim();
  }
  val = val.replace(/^bearer\s+/i, "").trim();
  return val;
}

export function loadKeyPoolFromEnv(params: {
  pluralEnv: string;
  singularEnv: string;
  idPrefix: string;
}): Array<{ id: string; value: string }> {
  const seen = new Set<string>();
  const items: Array<{ id: string; value: string }> = [];

  const pushUnique = (id: string, raw: string | undefined) => {
    const val = sanitizeApiKey(raw);
    if (!val || seen.has(val)) return;
    seen.add(val);
    items.push({ id, value: val });
  };

  const pluralRaw = process.env[params.pluralEnv]?.trim();
  if (pluralRaw) {
    const parts = pluralRaw
      .split(/[\n,]+/)
      .map((s) => sanitizeApiKey(s))
      .filter(Boolean);
    parts.forEach((part, idx) => {
      pushUnique(`${params.idPrefix}-${idx + 1}`, part);
    });
  }

  for (let i = 1; i <= 10; i++) {
    pushUnique(
      `${params.idPrefix}-${i}`,
      process.env[`${params.singularEnv}_${i}`]
    );
  }

  pushUnique(`${params.idPrefix}-default`, process.env[params.singularEnv]);

  return items;
}
