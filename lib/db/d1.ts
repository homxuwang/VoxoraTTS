import { randomUUID } from "crypto";
import { getCloudflareBindings, type D1DatabaseLike } from "@/lib/cloudflare";
import { FREE_STARTER_CREDITS } from "@/lib/plans";
import type {
  CreditTransaction,
  CreditTransactionType,
  Profile,
  TTSJob,
  TTSProviderName,
  UserTier,
} from "@/types/database";

interface QueryResult<T = Record<string, unknown>> {
  results: T[];
  changes: number;
}

interface D1RestResponse<T> {
  success: boolean;
  errors?: Array<{ code: number; message: string }>;
  result?: Array<{
    success: boolean;
    results?: T[];
    meta?: { changes?: number };
  }>;
}

async function queryD1Rest<T>(
  sql: string,
  params: unknown[]
): Promise<QueryResult<T>> {
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
  const databaseId = process.env.CLOUDFLARE_D1_DATABASE_ID;
  const apiToken = process.env.CLOUDFLARE_API_TOKEN;

  if (!accountId || !databaseId || !apiToken) {
    throw new Error(
      "Cloudflare D1 is not configured. Bind `DB` in wrangler.jsonc or set CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_D1_DATABASE_ID, and CLOUDFLARE_API_TOKEN."
    );
  }

  const res = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${accountId}/d1/database/${databaseId}/query`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ sql, params }),
    }
  );

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`Cloudflare D1 REST error (${res.status}): ${body}`);
  }

  const payload = (await res.json()) as D1RestResponse<T>;
  if (!payload.success || !payload.result?.[0]?.success) {
    const msg = payload.errors?.map((e) => e.message).join("; ") || "D1 query failed";
    throw new Error(msg);
  }

  const first = payload.result[0];
  return {
    results: first.results ?? [],
    changes: first.meta?.changes ?? 0,
  };
}

async function resolveD1Binding(): Promise<D1DatabaseLike | null> {
  const bindings = await getCloudflareBindings();
  return bindings?.DB ?? null;
}

export async function isD1Configured(): Promise<boolean> {
  const binding = await resolveD1Binding();
  if (binding) return true;
  return Boolean(
    process.env.CLOUDFLARE_ACCOUNT_ID &&
      process.env.CLOUDFLARE_D1_DATABASE_ID &&
      process.env.CLOUDFLARE_API_TOKEN
  );
}

export async function executeD1Query<T = Record<string, unknown>>(
  sql: string,
  params: unknown[] = []
): Promise<QueryResult<T>> {
  const db = await resolveD1Binding();
  if (db) {
    const stmt = db.prepare(sql).bind(...params);
    const out = await stmt.all<T>();
    return {
      results: out.results ?? [],
      changes: out.meta?.changes ?? 0,
    };
  }
  return queryD1Rest<T>(sql, params);
}

const executeQuery = executeD1Query;

function mapUserRow(row: Record<string, unknown>): Profile {
  return {
    id: String(row.id),
    email: (row.email as string | null) ?? null,
    full_name: (row.full_name as string | null) ?? null,
    avatar_url: (row.avatar_url as string | null) ?? null,
    credits_balance: Number(row.credits_balance ?? 0),
    tier: (row.tier === "pro" ? "pro" : "free") as UserTier,
    stripe_customer_id: (row.stripe_customer_id as string | null) ?? null,
    stripe_subscription_id:
      (row.stripe_subscription_id as string | null) ?? null,
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

function mapJobRow(row: Record<string, unknown>): TTSJob {
  const provider: TTSProviderName =
    row.provider === "breeze"
      ? "breeze"
      : row.provider === "mimo"
        ? "mimo"
        : row.provider === "opensource"
          ? "opensource"
          : "google";

  return {
    id: String(row.id),
    user_id: (row.user_id as string | null) ?? null,
    provider,
    voice_id: String(row.voice_id),
    voice_name: (row.voice_name as string | null) ?? null,
    text_preview: (row.text_preview as string | null) ?? null,
    text_hash: String(row.text_hash),
    char_count: Number(row.char_count ?? 0),
    credits_charged: Number(row.credits_charged ?? 0),
    audio_url: (row.audio_url as string | null) ?? null,
    cache_hit: Boolean(Number(row.cache_hit ?? 0)),
    status: (row.status as TTSJob["status"]) ?? "pending",
    error_message: (row.error_message as string | null) ?? null,
    expires_at: (row.expires_at as string | null) ?? null,
    created_at: String(row.created_at),
  };
}

function mapTransactionRow(row: Record<string, unknown>): CreditTransaction {
  let metadata: Record<string, unknown> = {};
  if (typeof row.metadata === "string") {
    try {
      metadata = JSON.parse(row.metadata) as Record<string, unknown>;
    } catch {
      metadata = {};
    }
  } else if (row.metadata && typeof row.metadata === "object") {
    metadata = row.metadata as Record<string, unknown>;
  }

  return {
    id: String(row.id),
    user_id: String(row.user_id),
    amount: Number(row.amount ?? 0),
    type: row.type as CreditTransactionType,
    reference_id: (row.reference_id as string | null) ?? null,
    metadata,
    created_at: String(row.created_at),
  };
}

// =============================================================================
// Users & Google OAuth Provisioning (Auto-grants 100 Free Starter Trial Credits)
// =============================================================================

export async function getUserById(userId: string): Promise<Profile | null> {
  if (!(await isD1Configured())) return null;
  const { results } = await executeQuery(
    "SELECT * FROM users WHERE id = ? LIMIT 1",
    [userId]
  );
  return results[0] ? mapUserRow(results[0]) : null;
}

export async function getUserByStripeCustomerId(
  stripeCustomerId: string
): Promise<Profile | null> {
  if (!(await isD1Configured())) return null;
  const { results } = await executeQuery(
    "SELECT * FROM users WHERE stripe_customer_id = ? LIMIT 1",
    [stripeCustomerId]
  );
  return results[0] ? mapUserRow(results[0]) : null;
}

export async function upsertGoogleUser(params: {
  googleSub: string;
  email: string;
  fullName: string | null;
  avatarUrl: string | null;
}): Promise<Profile> {
  // Check if user already exists by google_sub or email
  const existing = await executeQuery(
    "SELECT * FROM users WHERE google_sub = ? OR email = ? LIMIT 1",
    [params.googleSub, params.email]
  );

  if (existing.results[0]) {
    const existingId = String(existing.results[0].id);
    await executeQuery(
      `UPDATE users
          SET google_sub = COALESCE(google_sub, ?),
              email = ?,
              full_name = COALESCE(?, full_name),
              avatar_url = COALESCE(?, avatar_url),
              updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
        WHERE id = ?`,
      [
        params.googleSub,
        params.email,
        params.fullName,
        params.avatarUrl,
        existingId,
      ]
    );
    const updated = await getUserById(existingId);
    if (!updated) throw new Error("Failed to load updated user profile.");
    return updated;
  }

  const newUserId = randomUUID();
  const txId = randomUUID();

  await executeQuery(
    `INSERT INTO users (id, google_sub, email, full_name, avatar_url, credits_balance, tier)
     VALUES (?, ?, ?, ?, ?, ?, 'free')`,
    [
      newUserId,
      params.googleSub,
      params.email,
      params.fullName,
      params.avatarUrl,
      FREE_STARTER_CREDITS,
    ]
  );

  await executeQuery(
    `INSERT OR IGNORE INTO credit_transactions (id, user_id, amount, type, reference_id, metadata)
     VALUES (?, ?, ?, 'signup_bonus', ?, ?)`,
    [
      txId,
      newUserId,
      FREE_STARTER_CREDITS,
      newUserId,
      JSON.stringify({ reason: "Free Starter welcome trial credits" }),
    ]
  );

  const created = await getUserById(newUserId);
  if (!created) throw new Error("Failed to load newly provisioned user.");
  return created;
}

export async function getUserByEmail(email: string): Promise<Profile | null> {
  if (!(await isD1Configured())) return null;
  const normalized = email.trim().toLowerCase();
  const { results } = await executeQuery(
    "SELECT * FROM users WHERE lower(email) = ? LIMIT 1",
    [normalized]
  );
  return results[0] ? mapUserRow(results[0]) : null;
}

export async function upsertGitHubUser(params: {
  githubId: string;
  email: string;
  fullName: string | null;
  avatarUrl: string | null;
}): Promise<Profile> {
  const normalizedEmail = params.email.trim().toLowerCase();

  // Check if user already exists by github_id or email
  const existing = await executeQuery(
    "SELECT * FROM users WHERE github_id = ? OR lower(email) = ? LIMIT 1",
    [params.githubId, normalizedEmail]
  );

  if (existing.results[0]) {
    const existingId = String(existing.results[0].id);
    await executeQuery(
      `UPDATE users
          SET github_id = COALESCE(github_id, ?),
              email = COALESCE(email, ?),
              full_name = COALESCE(?, full_name),
              avatar_url = COALESCE(?, avatar_url),
              updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
        WHERE id = ?`,
      [
        params.githubId,
        normalizedEmail,
        params.fullName,
        params.avatarUrl,
        existingId,
      ]
    );
    const updated = await getUserById(existingId);
    if (!updated) throw new Error("Failed to load updated GitHub user.");
    return updated;
  }

  const newUserId = randomUUID();
  const txId = randomUUID();

  await executeQuery(
    `INSERT INTO users (id, github_id, email, full_name, avatar_url, credits_balance, tier)
     VALUES (?, ?, ?, ?, ?, ?, 'free')`,
    [
      newUserId,
      params.githubId,
      normalizedEmail,
      params.fullName,
      params.avatarUrl,
      FREE_STARTER_CREDITS,
    ]
  );

  await executeQuery(
    `INSERT OR IGNORE INTO credit_transactions (id, user_id, amount, type, reference_id, metadata)
     VALUES (?, ?, ?, 'signup_bonus', ?, ?)`,
    [
      txId,
      newUserId,
      FREE_STARTER_CREDITS,
      newUserId,
      JSON.stringify({ reason: "Free Starter welcome trial credits (GitHub)" }),
    ]
  );

  const created = await getUserById(newUserId);
  if (!created) throw new Error("Failed to load newly provisioned GitHub user.");
  return created;
}

// -----------------------------------------------------------------------------
// Email Registration OTP Verification (Cloudflare D1)
// -----------------------------------------------------------------------------

export class OtpCooldownError extends Error {
  readonly retryAfterSeconds: number;
  constructor(retryAfterSeconds: number) {
    super(`Please wait ${retryAfterSeconds}s before requesting another code.`);
    this.name = "OtpCooldownError";
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export class InvalidOtpError extends Error {
  constructor(message = "Invalid or expired verification code.") {
    super(message);
    this.name = "InvalidOtpError";
  }
}

const OTP_COOLDOWN_MS = 60_000;
const OTP_MAX_ATTEMPTS = 5;

export async function storeEmailVerificationCode(params: {
  email: string;
  codeHash: string;
  expiresAtMs: number;
}): Promise<void> {
  const normalizedEmail = params.email.trim().toLowerCase();
  const now = Date.now();

  const existing = await executeQuery<{ last_sent_at: number }>(
    "SELECT last_sent_at FROM email_verifications WHERE email = ? LIMIT 1",
    [normalizedEmail]
  );

  if (existing.results[0]) {
    const elapsed = now - Number(existing.results[0].last_sent_at ?? 0);
    if (elapsed < OTP_COOLDOWN_MS) {
      const waitSec = Math.max(1, Math.ceil((OTP_COOLDOWN_MS - elapsed) / 1000));
      throw new OtpCooldownError(waitSec);
    }
  }

  await executeQuery(
    `INSERT INTO email_verifications (email, code_hash, expires_at, attempts, last_sent_at)
     VALUES (?, ?, ?, 0, ?)
     ON CONFLICT(email) DO UPDATE SET
       code_hash = excluded.code_hash,
       expires_at = excluded.expires_at,
       attempts = 0,
       last_sent_at = excluded.last_sent_at`,
    [normalizedEmail, params.codeHash, params.expiresAtMs, now]
  );
}

export async function verifyAndConsumeEmailCode(params: {
  email: string;
  codeHash: string;
}): Promise<void> {
  const normalizedEmail = params.email.trim().toLowerCase();
  const { results } = await executeQuery<{
    code_hash: string;
    expires_at: number;
    attempts: number;
  }>(
    "SELECT code_hash, expires_at, attempts FROM email_verifications WHERE email = ? LIMIT 1",
    [normalizedEmail]
  );

  const row = results[0];
  if (!row) {
    throw new InvalidOtpError("Please request an email verification code first.");
  }

  if (Date.now() > Number(row.expires_at)) {
    await executeQuery("DELETE FROM email_verifications WHERE email = ?", [
      normalizedEmail,
    ]);
    throw new InvalidOtpError("Verification code has expired. Please request a new one.");
  }

  if (Number(row.attempts) >= OTP_MAX_ATTEMPTS) {
    await executeQuery("DELETE FROM email_verifications WHERE email = ?", [
      normalizedEmail,
    ]);
    throw new InvalidOtpError("Too many incorrect attempts. Please request a new code.");
  }

  if (row.code_hash !== params.codeHash) {
    await executeQuery(
      "UPDATE email_verifications SET attempts = attempts + 1 WHERE email = ?",
      [normalizedEmail]
    );
    throw new InvalidOtpError("Incorrect verification code. Please check and try again.");
  }

  // Valid match — consume code immediately so it cannot be reused
  await executeQuery("DELETE FROM email_verifications WHERE email = ?", [
    normalizedEmail,
  ]);
}

export class EmailAlreadyExistsError extends Error {
  constructor(message = "EMAIL_ALREADY_EXISTS") {
    super(message);
    this.name = "EmailAlreadyExistsError";
  }
}

export async function registerEmailUser(params: {
  email: string;
  passwordHash: string;
  fullName?: string | null;
}): Promise<Profile> {
  const normalizedEmail = params.email.trim().toLowerCase();

  const existing = await executeQuery(
    "SELECT id FROM users WHERE lower(email) = ? LIMIT 1",
    [normalizedEmail]
  );

  if (existing.results[0]) {
    throw new EmailAlreadyExistsError();
  }

  const newUserId = randomUUID();
  const txId = randomUUID();

  await executeQuery(
    `INSERT INTO users (id, email, password_hash, full_name, credits_balance, tier)
     VALUES (?, ?, ?, ?, ?, 'free')`,
    [
      newUserId,
      normalizedEmail,
      params.passwordHash,
      params.fullName?.trim() || normalizedEmail.split("@")[0],
      FREE_STARTER_CREDITS,
    ]
  );

  await executeQuery(
    `INSERT OR IGNORE INTO credit_transactions (id, user_id, amount, type, reference_id, metadata)
     VALUES (?, ?, ?, 'signup_bonus', ?, ?)`,
    [
      txId,
      newUserId,
      FREE_STARTER_CREDITS,
      newUserId,
      JSON.stringify({ reason: "Email signup free trial credits" }),
    ]
  );

  const created = await getUserById(newUserId);
  if (!created) throw new Error("Failed to load newly registered user.");
  return created;
}

export async function getUserAuthRecordByEmail(
  email: string
): Promise<{ profile: Profile; passwordHash: string | null } | null> {
  if (!(await isD1Configured())) return null;
  const normalizedEmail = email.trim().toLowerCase();
  const { results } = await executeQuery(
    "SELECT * FROM users WHERE lower(email) = ? LIMIT 1",
    [normalizedEmail]
  );
  if (!results[0]) return null;
  return {
    profile: mapUserRow(results[0]),
    passwordHash: (results[0].password_hash as string | null) ?? null,
  };
}

// =============================================================================
// Atomic Credit Operations (SQLite Single-Writer Conditional Updates + Unique Ref)
// =============================================================================

export class InsufficientCreditsError extends Error {
  constructor(message = "INSUFFICIENT_CREDITS") {
    super(message);
    this.name = "InsufficientCreditsError";
  }
}

/**
 * Atomically deducts credits ONLY when `credits_balance >= amount`.
 * Because SQLite serializes writes and enforces `WHERE credits_balance >= ?`,
 * concurrent requests can never double-spend or drop below 0.
 */
export async function deductCredits(
  userId: string,
  amount: number,
  jobId: string
): Promise<number> {
  if (!Number.isInteger(amount) || amount <= 0) {
    throw new Error("Deduction amount must be a positive integer.");
  }

  const updateRes = await executeQuery(
    `UPDATE users
        SET credits_balance = credits_balance - ?,
            updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
      WHERE id = ? AND credits_balance >= ?`,
    [amount, userId, amount]
  );

  if (updateRes.changes !== 1) {
    const profile = await getUserById(userId);
    if (!profile) {
      throw new Error(`PROFILE_NOT_FOUND: User ${userId} does not exist.`);
    }
    throw new InsufficientCreditsError(
      `INSUFFICIENT_CREDITS: Balance ${profile.credits_balance} is less than required ${amount}`
    );
  }

  await executeQuery(
    `INSERT OR IGNORE INTO credit_transactions (id, user_id, amount, type, reference_id, metadata)
     VALUES (?, ?, ?, 'usage', ?, ?)`,
    [
      randomUUID(),
      userId,
      -amount,
      jobId,
      JSON.stringify({ job_id: jobId }),
    ]
  );

  const updated = await getUserById(userId);
  return updated?.credits_balance ?? 0;
}

/**
 * Atomically & idempotently refunds credits if upstream synthesis or R2 fails.
 * Relies on UNIQUE(type, reference_id) so calling twice for the same jobId
 * never double-refunds.
 */
export async function refundCredits(
  userId: string,
  amount: number,
  jobId: string
): Promise<number> {
  if (!Number.isInteger(amount) || amount <= 0) {
    throw new Error("Refund amount must be a positive integer.");
  }

  const insertTx = await executeQuery(
    `INSERT OR IGNORE INTO credit_transactions (id, user_id, amount, type, reference_id, metadata)
     VALUES (?, ?, ?, 'refund', ?, ?)`,
    [
      randomUUID(),
      userId,
      amount,
      jobId,
      JSON.stringify({ job_id: jobId, reason: "Upstream TTS synthesis failure" }),
    ]
  );

  if (insertTx.changes === 1) {
    await executeQuery(
      `UPDATE users
          SET credits_balance = credits_balance + ?,
              updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
        WHERE id = ?`,
      [amount, userId]
    );
  }

  const updated = await getUserById(userId);
  return updated?.credits_balance ?? 0;
}

/**
 * Atomically & idempotently grants purchased or subscription renewal credits.
 */
export async function grantPurchasedCredits(params: {
  userId: string;
  amount: number;
  referenceId: string;
  upgradeToPro?: boolean;
  stripeCustomerId?: string | null;
  stripeSubscriptionId?: string | null;
  planId?: string | null;
  amountCents?: number | null;
  currency?: string | null;
  billingMode?: "payment" | "subscription" | "renewal" | null;
}): Promise<number> {
  const {
    userId,
    amount,
    referenceId,
    upgradeToPro = false,
    stripeCustomerId = null,
    stripeSubscriptionId = null,
    planId = null,
    amountCents = null,
    currency = null,
    billingMode = null,
  } = params;

  if (!Number.isInteger(amount) || amount <= 0) {
    throw new Error("Grant amount must be a positive integer.");
  }

  const insertTx = await executeQuery(
    `INSERT OR IGNORE INTO credit_transactions (id, user_id, amount, type, reference_id, metadata)
     VALUES (?, ?, ?, 'purchase', ?, ?)`,
    [
      randomUUID(),
      userId,
      amount,
      referenceId,
      JSON.stringify({
        upgrade_to_pro: upgradeToPro,
        stripe_customer_id: stripeCustomerId,
        stripe_subscription_id: stripeSubscriptionId,
        ...(planId ? { plan_id: planId } : {}),
        ...(typeof amountCents === "number" && Number.isFinite(amountCents)
          ? { amount_cents: Math.round(amountCents) }
          : {}),
        ...(currency ? { currency: currency.toLowerCase() } : {}),
        ...(billingMode ? { billing_mode: billingMode } : {}),
      }),
    ]
  );

  if (insertTx.changes === 1) {
    await executeQuery(
      `UPDATE users
          SET credits_balance = credits_balance + ?,
              tier = CASE WHEN ? = 1 THEN 'pro' ELSE tier END,
              stripe_customer_id = COALESCE(?, stripe_customer_id),
              stripe_subscription_id = COALESCE(?, stripe_subscription_id),
              updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
        WHERE id = ?`,
      [
        amount,
        upgradeToPro ? 1 : 0,
        stripeCustomerId,
        stripeSubscriptionId,
        userId,
      ]
    );
  }

  const updated = await getUserById(userId);
  return updated?.credits_balance ?? 0;
}

/**
 * Checks whether a user has already completed a purchase for a specific plan
 * (used to enforce once-per-account plans such as `trial_pack`).
 */
export async function hasUserPurchasedPlan(
  userId: string,
  planId: string
): Promise<boolean> {
  const res = await executeQuery<{ found: number }>(
    `SELECT 1 AS found
       FROM credit_transactions
      WHERE user_id = ?
        AND type = 'purchase'
        AND json_extract(metadata, '$.plan_id') = ?
      LIMIT 1`,
    [userId, planId]
  );
  return res.results.length > 0;
}

export async function downgradeSubscriptionByCustomerId(
  stripeCustomerId: string
): Promise<void> {
  await executeQuery(
    `UPDATE users
        SET tier = 'free',
            stripe_subscription_id = NULL,
            updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
      WHERE stripe_customer_id = ?`,
    [stripeCustomerId]
  );
}

// =============================================================================
// TTS Jobs & User History
// =============================================================================

export async function insertTTSJob(params: {
  id: string;
  userId: string | null;
  provider: TTSProviderName;
  voiceId: string;
  voiceName: string;
  textPreview: string;
  textHash: string;
  charCount: number;
  creditsCharged: number;
  audioUrl?: string | null;
  cacheHit: boolean;
  status: TTSJob["status"];
  expiresAt?: string | null;
}): Promise<void> {
  if (!(await isD1Configured())) return;
  try {
    await executeQuery(
      `INSERT INTO tts_jobs (
         id, user_id, provider, voice_id, voice_name, text_preview,
         text_hash, char_count, credits_charged, audio_url, cache_hit, status, expires_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        params.id,
        params.userId,
        params.provider,
        params.voiceId,
        params.voiceName,
        params.textPreview,
        params.textHash,
        params.charCount,
        params.creditsCharged,
        params.audioUrl ?? null,
        params.cacheHit ? 1 : 0,
        params.status,
        params.expiresAt ?? null,
      ]
    );
  } catch {
    // Graceful fallback if migration 0005_job_retention.sql has not been applied yet
    await executeQuery(
      `INSERT INTO tts_jobs (
         id, user_id, provider, voice_id, voice_name, text_preview,
         text_hash, char_count, credits_charged, audio_url, cache_hit, status
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        params.id,
        params.userId,
        params.provider,
        params.voiceId,
        params.voiceName,
        params.textPreview,
        params.textHash,
        params.charCount,
        params.creditsCharged,
        params.audioUrl ?? null,
        params.cacheHit ? 1 : 0,
        params.status,
      ]
    );
  }
}

export async function markTTSJobCompleted(
  jobId: string,
  audioUrl: string,
  expiresAt?: string | null
): Promise<void> {
  if (!(await isD1Configured())) return;
  try {
    await executeQuery(
      `UPDATE tts_jobs SET status = 'completed', audio_url = ?, expires_at = COALESCE(?, expires_at) WHERE id = ?`,
      [audioUrl, expiresAt ?? null, jobId]
    );
  } catch {
    await executeQuery(
      `UPDATE tts_jobs SET status = 'completed', audio_url = ? WHERE id = ?`,
      [audioUrl, jobId]
    );
  }
}

export async function markTTSJobFailed(
  jobId: string,
  errorMessage: string
): Promise<void> {
  if (!(await isD1Configured())) return;
  await executeQuery(
    `UPDATE tts_jobs SET status = 'failed', credits_charged = 0, error_message = ? WHERE id = ?`,
    [errorMessage.slice(0, 500), jobId]
  );
}

export async function getUserHistory(userId: string): Promise<{
  jobs: TTSJob[];
  transactions: CreditTransaction[];
}> {
  if (!(await isD1Configured())) {
    return { jobs: [], transactions: [] };
  }

  const [jobsRes, txRes] = await Promise.all([
    executeQuery(
      `SELECT * FROM tts_jobs WHERE user_id = ? ORDER BY created_at DESC LIMIT 50`,
      [userId]
    ),
    executeQuery(
      `SELECT * FROM credit_transactions WHERE user_id = ? ORDER BY created_at DESC LIMIT 30`,
      [userId]
    ),
  ]);

  return {
    jobs: jobsRes.results.map(mapJobRow),
    transactions: txRes.results.map(mapTransactionRow),
  };
}

// -----------------------------------------------------------------------------
// Multi-Account Traffic Balancing (Monthly Character Usage & Cooldowns)
// -----------------------------------------------------------------------------

export interface ProviderAccountUsageRow {
  month_key: string;
  provider: string;
  bucket: string;
  account_id: string;
  chars_used: number;
  requests_count: number;
  cooldown_until: number;
  last_error: string | null;
  updated_at: string;
}

export function getCurrentMonthKey(): string {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

export async function getAccountUsageMap(
  provider: string,
  bucket: string,
  monthKey = getCurrentMonthKey()
): Promise<Map<string, ProviderAccountUsageRow>> {
  const map = new Map<string, ProviderAccountUsageRow>();
  if (!(await isD1Configured())) return map;

  try {
    const res = await executeQuery(
      `SELECT month_key, provider, bucket, account_id, chars_used, requests_count, cooldown_until, last_error, updated_at
       FROM provider_account_usage
       WHERE month_key = ? AND provider = ? AND bucket = ?`,
      [monthKey, provider, bucket]
    );
    for (const row of res.results) {
      const mapped: ProviderAccountUsageRow = {
        month_key: String(row.month_key),
        provider: String(row.provider),
        bucket: String(row.bucket),
        account_id: String(row.account_id),
        chars_used: Number(row.chars_used ?? 0),
        requests_count: Number(row.requests_count ?? 0),
        cooldown_until: Number(row.cooldown_until ?? 0),
        last_error: (row.last_error as string | null) ?? null,
        updated_at: String(row.updated_at ?? ""),
      };
      map.set(mapped.account_id, mapped);
    }
  } catch (err) {
    // Gracefully degrade if migration 0004 hasn't been applied yet
    console.warn("[d1] getAccountUsageMap skipped:", err);
  }
  return map;
}

export async function recordAccountUsage(
  provider: string,
  bucket: string,
  accountId: string,
  charsUsed: number,
  monthKey = getCurrentMonthKey()
): Promise<void> {
  if (!(await isD1Configured())) return;
  try {
    await executeQuery(
      `INSERT INTO provider_account_usage (month_key, provider, bucket, account_id, chars_used, requests_count, cooldown_until, last_error, updated_at)
       VALUES (?, ?, ?, ?, ?, 1, 0, NULL, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
       ON CONFLICT(month_key, provider, bucket, account_id) DO UPDATE SET
         chars_used = chars_used + excluded.chars_used,
         requests_count = requests_count + 1,
         cooldown_until = 0,
         last_error = NULL,
         updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`,
      [monthKey, provider, bucket, accountId, Math.max(0, Math.round(charsUsed))]
    );
  } catch (err) {
    console.warn("[d1] recordAccountUsage skipped:", err);
  }
}

export async function markAccountCooldown(
  provider: string,
  bucket: string,
  accountId: string,
  cooldownUntilMs: number,
  errorMessage: string,
  monthKey = getCurrentMonthKey()
): Promise<void> {
  if (!(await isD1Configured())) return;
  try {
    await executeQuery(
      `INSERT INTO provider_account_usage (month_key, provider, bucket, account_id, chars_used, requests_count, cooldown_until, last_error, updated_at)
       VALUES (?, ?, ?, ?, 0, 0, ?, ?, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
       ON CONFLICT(month_key, provider, bucket, account_id) DO UPDATE SET
         cooldown_until = excluded.cooldown_until,
         last_error = excluded.last_error,
         updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`,
      [
        monthKey,
        provider,
        bucket,
        accountId,
        cooldownUntilMs,
        errorMessage.slice(0, 300),
      ]
    );
  } catch (err) {
    console.warn("[d1] markAccountCooldown skipped:", err);
  }
}

export async function getMonthlyAccountUsageSummary(
  monthKey = getCurrentMonthKey()
): Promise<ProviderAccountUsageRow[]> {
  if (!(await isD1Configured())) return [];
  try {
    const res = await executeQuery(
      `SELECT month_key, provider, bucket, account_id, chars_used, requests_count, cooldown_until, last_error, updated_at
       FROM provider_account_usage
       WHERE month_key = ?
       ORDER BY provider ASC, bucket ASC, account_id ASC`,
      [monthKey]
    );
    return res.results.map((row) => ({
      month_key: String(row.month_key),
      provider: String(row.provider),
      bucket: String(row.bucket),
      account_id: String(row.account_id),
      chars_used: Number(row.chars_used ?? 0),
      requests_count: Number(row.requests_count ?? 0),
      cooldown_until: Number(row.cooldown_until ?? 0),
      last_error: (row.last_error as string | null) ?? null,
      updated_at: String(row.updated_at ?? ""),
    }));
  } catch {
    return [];
  }
}

export interface UsabilityFeedbackInsertInput {
  id: string;
  userId: string | null;
  contactEmail: string | null;
  rating: number;
  workedWell: boolean;
  needs: string[];
  comment: string | null;
  provider: string | null;
  voiceId: string | null;
  voiceName: string | null;
  charCount: number;
  isBrowserLocal: boolean;
  locale: "zh" | "en";
  pagePath: string | null;
  clientIpHash: string | null;
  userAgent: string | null;
}

export async function insertUsabilityFeedback(
  input: UsabilityFeedbackInsertInput
): Promise<void> {
  await executeQuery(
    `INSERT INTO usability_feedback (
      id,
      user_id,
      contact_email,
      rating,
      worked_well,
      needs_json,
      comment,
      provider,
      voice_id,
      voice_name,
      char_count,
      is_browser_local,
      locale,
      page_path,
      client_ip_hash,
      user_agent
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      input.id,
      input.userId,
      input.contactEmail,
      Math.max(1, Math.min(5, Math.round(input.rating))),
      input.workedWell ? 1 : 0,
      JSON.stringify(input.needs),
      input.comment,
      input.provider,
      input.voiceId,
      input.voiceName,
      Math.max(0, Math.round(input.charCount)),
      input.isBrowserLocal ? 1 : 0,
      input.locale,
      input.pagePath,
      input.clientIpHash,
      input.userAgent,
    ]
  );
}

export interface ClientErrorLogInsertInput {
  id: string;
  fingerprint: string;
  source: string;
  severity: "warning" | "error" | "fatal";
  message: string;
  stack: string | null;
  pageUrl: string | null;
  pagePath: string | null;
  component: string | null;
  voiceId: string | null;
  provider: string | null;
  locale: string | null;
  userId: string | null;
  userEmail: string | null;
  userAgent: string | null;
  viewport: string | null;
  clientIpHash: string | null;
  metadata: Record<string, unknown>;
}

export async function insertClientErrorLog(
  input: ClientErrorLogInsertInput
): Promise<void> {
  await executeQuery(
    `INSERT INTO client_error_logs (
      id,
      fingerprint,
      source,
      severity,
      message,
      stack,
      page_url,
      page_path,
      component,
      voice_id,
      provider,
      locale,
      user_id,
      user_email,
      user_agent,
      viewport,
      client_ip_hash,
      metadata_json,
      status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'open')`,
    [
      input.id,
      input.fingerprint,
      input.source,
      input.severity,
      input.message,
      input.stack,
      input.pageUrl,
      input.pagePath,
      input.component,
      input.voiceId,
      input.provider,
      input.locale,
      input.userId,
      input.userEmail,
      input.userAgent,
      input.viewport,
      input.clientIpHash,
      JSON.stringify(input.metadata ?? {}),
    ]
  );
}


