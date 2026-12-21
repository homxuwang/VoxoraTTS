import { randomUUID } from "crypto";
import {
  executeD1Query,
  getCurrentMonthKey,
  getMonthlyAccountUsageSummary,
  getUserById,
  isD1Configured,
  type ProviderAccountUsageRow,
} from "@/lib/db/d1";
import type {
  CreditTransactionType,
  Profile,
  TTSJobStatus,
  TTSProviderName,
  UserTier,
} from "@/types/database";

// =============================================================================
// Types
// =============================================================================

export interface AdminUserSummary {
  id: string;
  email: string | null;
  full_name: string | null;
  avatar_url: string | null;
  credits_balance: number;
  tier: UserTier;
  stripe_customer_id: string | null;
  stripe_subscription_id: string | null;
  has_google: boolean;
  has_github: boolean;
  has_password: boolean;
  job_count: number;
  total_chars: number;
  total_purchased_credits: number;
  purchase_count: number;
  last_job_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface AdminPaymentRecord {
  id: string;
  user_id: string;
  user_email: string | null;
  user_name: string | null;
  user_tier: UserTier;
  amount: number;
  type: CreditTransactionType;
  reference_id: string | null;
  metadata: Record<string, unknown>;
  plan_id: string | null;
  plan_label: string | null;
  amount_cents: number | null;
  currency: string;
  is_estimated_amount: boolean;
  created_at: string;
}

export interface AdminUsageJobRecord {
  id: string;
  user_id: string | null;
  user_email: string | null;
  user_name: string | null;
  provider: TTSProviderName;
  voice_id: string;
  voice_name: string | null;
  text_preview: string | null;
  char_count: number;
  credits_charged: number;
  audio_url: string | null;
  cache_hit: boolean;
  status: TTSJobStatus;
  error_message: string | null;
  created_at: string;
}

export interface AdminProviderBreakdown {
  provider: string;
  jobCount: number;
  completedCount: number;
  failedCount: number;
  totalChars: number;
  totalCredits: number;
  cacheHits: number;
}

export interface AdminTopVoice {
  voice_id: string;
  voice_name: string | null;
  provider: string;
  jobCount: number;
  totalChars: number;
}

export interface AdminDailyPoint {
  date: string; // YYYY-MM-DD (UTC)
  newUsers: number;
  jobs: number;
  chars: number;
  purchases: number;
}

export interface AdminOverviewData {
  dbConfigured: boolean;
  generatedAt: string;
  monthKey: string;
  users: {
    total: number;
    newToday: number;
    new7d: number;
    new30d: number;
    proCount: number;
    payingCount: number;
    freeCount: number;
    googleCount: number;
    githubCount: number;
    emailOnlyCount: number;
    totalCreditsBalance: number;
  };
  payments: {
    totalOrders: number;
    orders30d: number;
    totalCreditsPurchased: number;
    creditsPurchased30d: number;
    revenueCents: number;
    revenue30dCents: number;
    refundCount: number;
    refundCredits: number;
  };
  usage: {
    totalJobs: number;
    jobsToday: number;
    jobs7d: number;
    jobs30d: number;
    completedJobs: number;
    failedJobs: number;
    totalChars: number;
    chars30d: number;
    totalCreditsCharged: number;
    cacheHits: number;
    authenticatedJobs: number;
    anonymousJobs: number;
  };
  byProvider: AdminProviderBreakdown[];
  topVoices: AdminTopVoice[];
  dailyTrend: AdminDailyPoint[];
  providerAccountUsage: ProviderAccountUsageRow[];
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

// =============================================================================
// Helpers
// =============================================================================

function parseMetadata(raw: unknown): Record<string, unknown> {
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object"
        ? (parsed as Record<string, unknown>)
        : {};
    } catch {
      return {};
    }
  }
  if (raw && typeof raw === "object") {
    return raw as Record<string, unknown>;
  }
  return {};
}

const PLAN_LABELS: Record<string, string> = {
  credits_500: "Starter Pack (10,000)",
  credits_2000: "Creator Pack (40,000)",
  pro_monthly: "Pro Studio (Monthly)",
};

export function inferPurchasePricing(
  credits: number,
  metadata: Record<string, unknown>
): {
  planId: string | null;
  planLabel: string | null;
  amountCents: number | null;
  currency: string;
  isEstimated: boolean;
} {
  const metaPlanId =
    typeof metadata.plan_id === "string" ? metadata.plan_id : null;
  const metaAmountCents =
    typeof metadata.amount_cents === "number" &&
    Number.isFinite(metadata.amount_cents)
      ? Math.round(metadata.amount_cents)
      : null;
  const currency =
    typeof metadata.currency === "string" && metadata.currency
      ? metadata.currency.toLowerCase()
      : "usd";
  const upgradeToPro = Boolean(metadata.upgrade_to_pro);

  if (metaAmountCents !== null) {
    return {
      planId: metaPlanId,
      planLabel: (metaPlanId && PLAN_LABELS[metaPlanId]) || metaPlanId,
      amountCents: metaAmountCents,
      currency,
      isEstimated: false,
    };
  }

  // Fallback estimation for historical purchases recorded before amount_cents metadata
  if (
    metaPlanId === "pro_monthly" ||
    upgradeToPro ||
    credits === 30000 ||
    credits === 1500
  ) {
    return {
      planId: "pro_monthly",
      planLabel: PLAN_LABELS.pro_monthly,
      amountCents: 1900,
      currency: "usd",
      isEstimated: true,
    };
  }
  if (
    metaPlanId === "credits_2000" ||
    credits === 40000 ||
    credits === 2000
  ) {
    return {
      planId: "credits_2000",
      planLabel: PLAN_LABELS.credits_2000,
      amountCents: 2900,
      currency: "usd",
      isEstimated: true,
    };
  }
  if (metaPlanId === "credits_500" || credits === 10000 || credits === 500) {
    return {
      planId: "credits_500",
      planLabel: PLAN_LABELS.credits_500,
      amountCents: 900,
      currency: "usd",
      isEstimated: true,
    };
  }

  return {
    planId: metaPlanId,
    planLabel: metaPlanId,
    amountCents: null,
    currency,
    isEstimated: true,
  };
}

function buildUtcDateRange(days: number): string[] {
  const out: string[] = [];
  const now = new Date();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - i)
    );
    out.push(d.toISOString().slice(0, 10));
  }
  return out;
}

function isoDaysAgo(days: number): string {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
}

function isoStartOfTodayUtc(): string {
  const now = new Date();
  return new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  ).toISOString();
}

// =============================================================================
// 1. Admin Overview (KPIs + Trends + Provider Telemetry)
// =============================================================================

export async function getAdminOverview(days = 14): Promise<AdminOverviewData> {
  const safeDays = Math.min(Math.max(Math.floor(days), 7), 60);
  const monthKey = getCurrentMonthKey();
  const generatedAt = new Date().toISOString();

  const emptyOverview: AdminOverviewData = {
    dbConfigured: false,
    generatedAt,
    monthKey,
    users: {
      total: 0,
      newToday: 0,
      new7d: 0,
      new30d: 0,
      proCount: 0,
      payingCount: 0,
      freeCount: 0,
      googleCount: 0,
      githubCount: 0,
      emailOnlyCount: 0,
      totalCreditsBalance: 0,
    },
    payments: {
      totalOrders: 0,
      orders30d: 0,
      totalCreditsPurchased: 0,
      creditsPurchased30d: 0,
      revenueCents: 0,
      revenue30dCents: 0,
      refundCount: 0,
      refundCredits: 0,
    },
    usage: {
      totalJobs: 0,
      jobsToday: 0,
      jobs7d: 0,
      jobs30d: 0,
      completedJobs: 0,
      failedJobs: 0,
      totalChars: 0,
      chars30d: 0,
      totalCreditsCharged: 0,
      cacheHits: 0,
      authenticatedJobs: 0,
      anonymousJobs: 0,
    },
    byProvider: [],
    topVoices: [],
    dailyTrend: buildUtcDateRange(safeDays).map((date) => ({
      date,
      newUsers: 0,
      jobs: 0,
      chars: 0,
      purchases: 0,
    })),
    providerAccountUsage: [],
  };

  if (!(await isD1Configured())) {
    return emptyOverview;
  }

  const todayIso = isoStartOfTodayUtc();
  const ago7dIso = isoDaysAgo(7);
  const ago30dIso = isoDaysAgo(30);
  const trendDates = buildUtcDateRange(safeDays);
  const trendStartIso = `${trendDates[0]}T00:00:00.000Z`;

  const [
    userStatsRes,
    purchaseRowsRes,
    refundStatsRes,
    usageStatsRes,
    byProviderRes,
    topVoicesRes,
    dailyUsersRes,
    dailyJobsRes,
    dailyPurchasesRes,
    providerAccountUsage,
  ] = await Promise.all([
    executeD1Query(
      `SELECT
         COUNT(*) AS total,
         SUM(CASE WHEN created_at >= ? THEN 1 ELSE 0 END) AS new_today,
         SUM(CASE WHEN created_at >= ? THEN 1 ELSE 0 END) AS new_7d,
         SUM(CASE WHEN created_at >= ? THEN 1 ELSE 0 END) AS new_30d,
         SUM(CASE WHEN tier = 'pro' THEN 1 ELSE 0 END) AS pro_count,
         SUM(CASE WHEN stripe_customer_id IS NOT NULL THEN 1 ELSE 0 END) AS paying_count,
         SUM(CASE WHEN google_sub IS NOT NULL THEN 1 ELSE 0 END) AS google_count,
         SUM(CASE WHEN github_id IS NOT NULL THEN 1 ELSE 0 END) AS github_count,
         SUM(CASE WHEN google_sub IS NULL AND github_id IS NULL THEN 1 ELSE 0 END) AS email_only_count,
         COALESCE(SUM(credits_balance), 0) AS total_credits_balance
       FROM users`,
      [todayIso, ago7dIso, ago30dIso]
    ).catch(() =>
      // Fallback if migration 0006 (github_id) hasn't been applied yet
      executeD1Query(
        `SELECT
           COUNT(*) AS total,
           SUM(CASE WHEN created_at >= ? THEN 1 ELSE 0 END) AS new_today,
           SUM(CASE WHEN created_at >= ? THEN 1 ELSE 0 END) AS new_7d,
           SUM(CASE WHEN created_at >= ? THEN 1 ELSE 0 END) AS new_30d,
           SUM(CASE WHEN tier = 'pro' THEN 1 ELSE 0 END) AS pro_count,
           SUM(CASE WHEN stripe_customer_id IS NOT NULL THEN 1 ELSE 0 END) AS paying_count,
           SUM(CASE WHEN google_sub IS NOT NULL THEN 1 ELSE 0 END) AS google_count,
           0 AS github_count,
           SUM(CASE WHEN google_sub IS NULL THEN 1 ELSE 0 END) AS email_only_count,
           COALESCE(SUM(credits_balance), 0) AS total_credits_balance
         FROM users`,
        [todayIso, ago7dIso, ago30dIso]
      )
    ),
    executeD1Query(
      `SELECT amount, metadata, created_at
       FROM credit_transactions
       WHERE type = 'purchase'`
    ),
    executeD1Query(
      `SELECT
         COUNT(*) AS refund_count,
         COALESCE(SUM(amount), 0) AS refund_credits
       FROM credit_transactions
       WHERE type = 'refund'`
    ),
    executeD1Query(
      `SELECT
         COUNT(*) AS total_jobs,
         SUM(CASE WHEN created_at >= ? THEN 1 ELSE 0 END) AS jobs_today,
         SUM(CASE WHEN created_at >= ? THEN 1 ELSE 0 END) AS jobs_7d,
         SUM(CASE WHEN created_at >= ? THEN 1 ELSE 0 END) AS jobs_30d,
         SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) AS completed_jobs,
         SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) AS failed_jobs,
         COALESCE(SUM(char_count), 0) AS total_chars,
         COALESCE(SUM(CASE WHEN created_at >= ? THEN char_count ELSE 0 END), 0) AS chars_30d,
         COALESCE(SUM(credits_charged), 0) AS total_credits_charged,
         SUM(CASE WHEN cache_hit = 1 THEN 1 ELSE 0 END) AS cache_hits,
         SUM(CASE WHEN user_id IS NOT NULL THEN 1 ELSE 0 END) AS auth_jobs,
         SUM(CASE WHEN user_id IS NULL THEN 1 ELSE 0 END) AS anon_jobs
       FROM tts_jobs`,
      [todayIso, ago7dIso, ago30dIso, ago30dIso]
    ),
    executeD1Query(
      `SELECT
         provider,
         COUNT(*) AS job_count,
         SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) AS completed_count,
         SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) AS failed_count,
         COALESCE(SUM(char_count), 0) AS total_chars,
         COALESCE(SUM(credits_charged), 0) AS total_credits,
         SUM(CASE WHEN cache_hit = 1 THEN 1 ELSE 0 END) AS cache_hits
       FROM tts_jobs
       GROUP BY provider
       ORDER BY job_count DESC`
    ),
    executeD1Query(
      `SELECT
         voice_id,
         MAX(voice_name) AS voice_name,
         provider,
         COUNT(*) AS job_count,
         COALESCE(SUM(char_count), 0) AS total_chars
       FROM tts_jobs
       GROUP BY voice_id, provider
       ORDER BY job_count DESC
       LIMIT 10`
    ),
    executeD1Query(
      `SELECT substr(created_at, 1, 10) AS day, COUNT(*) AS cnt
       FROM users
       WHERE created_at >= ?
       GROUP BY day`,
      [trendStartIso]
    ),
    executeD1Query(
      `SELECT substr(created_at, 1, 10) AS day, COUNT(*) AS cnt, COALESCE(SUM(char_count), 0) AS chars
       FROM tts_jobs
       WHERE created_at >= ?
       GROUP BY day`,
      [trendStartIso]
    ),
    executeD1Query(
      `SELECT substr(created_at, 1, 10) AS day, COUNT(*) AS cnt
       FROM credit_transactions
       WHERE type = 'purchase' AND created_at >= ?
       GROUP BY day`,
      [trendStartIso]
    ),
    getMonthlyAccountUsageSummary(monthKey),
  ]);

  const u = userStatsRes.results[0] ?? {};
  const totalUsers = Number(u.total ?? 0);
  const proCount = Number(u.pro_count ?? 0);

  let totalOrders = 0;
  let orders30d = 0;
  let totalCreditsPurchased = 0;
  let creditsPurchased30d = 0;
  let revenueCents = 0;
  let revenue30dCents = 0;

  for (const row of purchaseRowsRes.results) {
    const credits = Number(row.amount ?? 0);
    const createdAt = String(row.created_at ?? "");
    const meta = parseMetadata(row.metadata);
    const pricing = inferPurchasePricing(credits, meta);
    const cents = pricing.amountCents ?? 0;

    totalOrders += 1;
    totalCreditsPurchased += credits;
    revenueCents += cents;

    if (createdAt >= ago30dIso) {
      orders30d += 1;
      creditsPurchased30d += credits;
      revenue30dCents += cents;
    }
  }

  const r = refundStatsRes.results[0] ?? {};
  const j = usageStatsRes.results[0] ?? {};

  const usersByDay = new Map<string, number>();
  for (const row of dailyUsersRes.results) {
    usersByDay.set(String(row.day), Number(row.cnt ?? 0));
  }
  const jobsByDay = new Map<string, { jobs: number; chars: number }>();
  for (const row of dailyJobsRes.results) {
    jobsByDay.set(String(row.day), {
      jobs: Number(row.cnt ?? 0),
      chars: Number(row.chars ?? 0),
    });
  }
  const purchasesByDay = new Map<string, number>();
  for (const row of dailyPurchasesRes.results) {
    purchasesByDay.set(String(row.day), Number(row.cnt ?? 0));
  }

  const dailyTrend: AdminDailyPoint[] = trendDates.map((date) => ({
    date,
    newUsers: usersByDay.get(date) ?? 0,
    jobs: jobsByDay.get(date)?.jobs ?? 0,
    chars: jobsByDay.get(date)?.chars ?? 0,
    purchases: purchasesByDay.get(date) ?? 0,
  }));

  return {
    dbConfigured: true,
    generatedAt,
    monthKey,
    users: {
      total: totalUsers,
      newToday: Number(u.new_today ?? 0),
      new7d: Number(u.new_7d ?? 0),
      new30d: Number(u.new_30d ?? 0),
      proCount,
      payingCount: Number(u.paying_count ?? 0),
      freeCount: Math.max(0, totalUsers - proCount),
      googleCount: Number(u.google_count ?? 0),
      githubCount: Number(u.github_count ?? 0),
      emailOnlyCount: Number(u.email_only_count ?? 0),
      totalCreditsBalance: Number(u.total_credits_balance ?? 0),
    },
    payments: {
      totalOrders,
      orders30d,
      totalCreditsPurchased,
      creditsPurchased30d,
      revenueCents,
      revenue30dCents,
      refundCount: Number(r.refund_count ?? 0),
      refundCredits: Number(r.refund_credits ?? 0),
    },
    usage: {
      totalJobs: Number(j.total_jobs ?? 0),
      jobsToday: Number(j.jobs_today ?? 0),
      jobs7d: Number(j.jobs_7d ?? 0),
      jobs30d: Number(j.jobs_30d ?? 0),
      completedJobs: Number(j.completed_jobs ?? 0),
      failedJobs: Number(j.failed_jobs ?? 0),
      totalChars: Number(j.total_chars ?? 0),
      chars30d: Number(j.chars_30d ?? 0),
      totalCreditsCharged: Number(j.total_credits_charged ?? 0),
      cacheHits: Number(j.cache_hits ?? 0),
      authenticatedJobs: Number(j.auth_jobs ?? 0),
      anonymousJobs: Number(j.anon_jobs ?? 0),
    },
    byProvider: byProviderRes.results.map((row) => ({
      provider: String(row.provider ?? "google"),
      jobCount: Number(row.job_count ?? 0),
      completedCount: Number(row.completed_count ?? 0),
      failedCount: Number(row.failed_count ?? 0),
      totalChars: Number(row.total_chars ?? 0),
      totalCredits: Number(row.total_credits ?? 0),
      cacheHits: Number(row.cache_hits ?? 0),
    })),
    topVoices: topVoicesRes.results.map((row) => ({
      voice_id: String(row.voice_id ?? ""),
      voice_name: (row.voice_name as string | null) ?? null,
      provider: String(row.provider ?? "google"),
      jobCount: Number(row.job_count ?? 0),
      totalChars: Number(row.total_chars ?? 0),
    })),
    dailyTrend,
    providerAccountUsage,
  };
}

// =============================================================================
// 2. Paginated Users List & Management Actions
// =============================================================================

export async function getAdminUsers(options: {
  page?: number;
  pageSize?: number;
  search?: string;
  tier?: "all" | "free" | "pro";
  authProvider?: "all" | "google" | "github" | "email";
}): Promise<PaginatedResult<AdminUserSummary>> {
  const page = Math.max(1, Math.floor(options.page ?? 1));
  const pageSize = Math.min(100, Math.max(5, Math.floor(options.pageSize ?? 20)));
  const offset = (page - 1) * pageSize;

  if (!(await isD1Configured())) {
    return { items: [], total: 0, page, pageSize, totalPages: 1 };
  }

  const whereClauses: string[] = [];
  const params: unknown[] = [];

  const q = options.search?.trim();
  if (q) {
    const like = `%${q.toLowerCase()}%`;
    whereClauses.push(
      "(lower(COALESCE(u.email, '')) LIKE ? OR lower(COALESCE(u.full_name, '')) LIKE ? OR lower(u.id) LIKE ?)"
    );
    params.push(like, like, like);
  }

  if (options.tier === "pro" || options.tier === "free") {
    whereClauses.push("u.tier = ?");
    params.push(options.tier);
  }

  if (options.authProvider === "google") {
    whereClauses.push("u.google_sub IS NOT NULL");
  } else if (options.authProvider === "github") {
    whereClauses.push("u.github_id IS NOT NULL");
  } else if (options.authProvider === "email") {
    whereClauses.push("u.password_hash IS NOT NULL");
  }

  const whereSql =
    whereClauses.length > 0 ? `WHERE ${whereClauses.join(" AND ")}` : "";

  const countRes = await executeD1Query(
    `SELECT COUNT(*) AS total FROM users u ${whereSql}`,
    params
  );
  const total = Number(countRes.results[0]?.total ?? 0);

  const listRes = await executeD1Query(
    `SELECT
       u.id,
       u.email,
       u.full_name,
       u.avatar_url,
       u.credits_balance,
       u.tier,
       u.stripe_customer_id,
       u.stripe_subscription_id,
       (u.google_sub IS NOT NULL) AS has_google,
       (u.github_id IS NOT NULL) AS has_github,
       (u.password_hash IS NOT NULL) AS has_password,
       u.created_at,
       u.updated_at,
       COALESCE(j.job_count, 0) AS job_count,
       COALESCE(j.total_chars, 0) AS total_chars,
       j.last_job_at,
       COALESCE(p.total_purchased_credits, 0) AS total_purchased_credits,
       COALESCE(p.purchase_count, 0) AS purchase_count
     FROM users u
     LEFT JOIN (
       SELECT user_id, COUNT(*) AS job_count, COALESCE(SUM(char_count), 0) AS total_chars, MAX(created_at) AS last_job_at
       FROM tts_jobs
       WHERE user_id IS NOT NULL
       GROUP BY user_id
     ) j ON j.user_id = u.id
     LEFT JOIN (
       SELECT user_id, COALESCE(SUM(amount), 0) AS total_purchased_credits, COUNT(*) AS purchase_count
       FROM credit_transactions
       WHERE type = 'purchase'
       GROUP BY user_id
     ) p ON p.user_id = u.id
     ${whereSql}
     ORDER BY u.created_at DESC
     LIMIT ? OFFSET ?`,
    [...params, pageSize, offset]
  );

  const items: AdminUserSummary[] = listRes.results.map((row) => ({
    id: String(row.id),
    email: (row.email as string | null) ?? null,
    full_name: (row.full_name as string | null) ?? null,
    avatar_url: (row.avatar_url as string | null) ?? null,
    credits_balance: Number(row.credits_balance ?? 0),
    tier: (row.tier === "pro" ? "pro" : "free") as UserTier,
    stripe_customer_id: (row.stripe_customer_id as string | null) ?? null,
    stripe_subscription_id:
      (row.stripe_subscription_id as string | null) ?? null,
    has_google: Boolean(Number(row.has_google ?? 0)),
    has_github: Boolean(Number(row.has_github ?? 0)),
    has_password: Boolean(Number(row.has_password ?? 0)),
    job_count: Number(row.job_count ?? 0),
    total_chars: Number(row.total_chars ?? 0),
    total_purchased_credits: Number(row.total_purchased_credits ?? 0),
    purchase_count: Number(row.purchase_count ?? 0),
    last_job_at: (row.last_job_at as string | null) ?? null,
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  }));

  return {
    items,
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

export async function adminAdjustUserCredits(params: {
  userId: string;
  delta: number;
  reason: string;
  adminEmail: string;
}): Promise<Profile> {
  const { userId, delta, reason, adminEmail } = params;
  if (!Number.isInteger(delta) || delta === 0) {
    throw new Error("Credit adjustment delta must be a non-zero integer.");
  }

  const existing = await getUserById(userId);
  if (!existing) {
    throw new Error("User not found.");
  }

  const nextBalance = existing.credits_balance + delta;
  if (nextBalance < 0) {
    throw new Error(
      `Cannot deduct ${Math.abs(delta)} credits from balance ${existing.credits_balance}.`
    );
  }

  const updateRes = await executeD1Query(
    `UPDATE users
        SET credits_balance = credits_balance + ?,
            updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
      WHERE id = ? AND credits_balance + ? >= 0`,
    [delta, userId, delta]
  );

  if (updateRes.changes !== 1) {
    throw new Error("Failed to update user credit balance.");
  }

  // Uses existing CHECK constraint types ('refund' for positive grants, 'usage' for deductions)
  // so purchase revenue metrics stay untouched and no schema migration is required.
  const txType: CreditTransactionType = delta > 0 ? "refund" : "usage";
  const txId = randomUUID();
  await executeD1Query(
    `INSERT INTO credit_transactions (id, user_id, amount, type, reference_id, metadata)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [
      txId,
      userId,
      delta,
      txType,
      `admin_adj_${txId}`,
      JSON.stringify({
        admin_adjustment: true,
        admin_email: adminEmail,
        reason: reason.trim() || "Manual admin credit adjustment",
      }),
    ]
  );

  const updated = await getUserById(userId);
  if (!updated) throw new Error("Failed to reload updated user.");
  return updated;
}

export async function adminUpdateUserTier(params: {
  userId: string;
  tier: UserTier;
}): Promise<Profile> {
  const existing = await getUserById(params.userId);
  if (!existing) {
    throw new Error("User not found.");
  }

  await executeD1Query(
    `UPDATE users
        SET tier = ?,
            updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
      WHERE id = ?`,
    [params.tier, params.userId]
  );

  const updated = await getUserById(params.userId);
  if (!updated) throw new Error("Failed to reload updated user.");
  return updated;
}

// =============================================================================
// 3. Paginated Payments & Credit Transactions
// =============================================================================

export async function getAdminPayments(options: {
  page?: number;
  pageSize?: number;
  search?: string;
  type?: "all" | CreditTransactionType;
}): Promise<PaginatedResult<AdminPaymentRecord>> {
  const page = Math.max(1, Math.floor(options.page ?? 1));
  const pageSize = Math.min(100, Math.max(5, Math.floor(options.pageSize ?? 25)));
  const offset = (page - 1) * pageSize;

  if (!(await isD1Configured())) {
    return { items: [], total: 0, page, pageSize, totalPages: 1 };
  }

  const whereClauses: string[] = [];
  const params: unknown[] = [];

  if (options.type && options.type !== "all") {
    whereClauses.push("t.type = ?");
    params.push(options.type);
  }

  const q = options.search?.trim();
  if (q) {
    const like = `%${q.toLowerCase()}%`;
    whereClauses.push(
      "(lower(COALESCE(u.email, '')) LIKE ? OR lower(COALESCE(u.full_name, '')) LIKE ? OR lower(COALESCE(t.reference_id, '')) LIKE ?)"
    );
    params.push(like, like, like);
  }

  const whereSql =
    whereClauses.length > 0 ? `WHERE ${whereClauses.join(" AND ")}` : "";

  const countRes = await executeD1Query(
    `SELECT COUNT(*) AS total
     FROM credit_transactions t
     LEFT JOIN users u ON u.id = t.user_id
     ${whereSql}`,
    params
  );
  const total = Number(countRes.results[0]?.total ?? 0);

  const listRes = await executeD1Query(
    `SELECT
       t.id,
       t.user_id,
       t.amount,
       t.type,
       t.reference_id,
       t.metadata,
       t.created_at,
       u.email AS user_email,
       u.full_name AS user_name,
       u.tier AS user_tier
     FROM credit_transactions t
     LEFT JOIN users u ON u.id = t.user_id
     ${whereSql}
     ORDER BY t.created_at DESC
     LIMIT ? OFFSET ?`,
    [...params, pageSize, offset]
  );

  const items: AdminPaymentRecord[] = listRes.results.map((row) => {
    const amount = Number(row.amount ?? 0);
    const type = row.type as CreditTransactionType;
    const metadata = parseMetadata(row.metadata);
    const pricing =
      type === "purchase"
        ? inferPurchasePricing(amount, metadata)
        : {
            planId: null,
            planLabel: null,
            amountCents: null,
            currency: "usd",
            isEstimated: false,
          };

    return {
      id: String(row.id),
      user_id: String(row.user_id),
      user_email: (row.user_email as string | null) ?? null,
      user_name: (row.user_name as string | null) ?? null,
      user_tier: (row.user_tier === "pro" ? "pro" : "free") as UserTier,
      amount,
      type,
      reference_id: (row.reference_id as string | null) ?? null,
      metadata,
      plan_id: pricing.planId,
      plan_label: pricing.planLabel,
      amount_cents: pricing.amountCents,
      currency: pricing.currency,
      is_estimated_amount: pricing.isEstimated,
      created_at: String(row.created_at),
    };
  });

  return {
    items,
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

// =============================================================================
// 4. Paginated TTS Usage Jobs
// =============================================================================

export async function getAdminUsageJobs(options: {
  page?: number;
  pageSize?: number;
  search?: string;
  provider?: "all" | TTSProviderName;
  status?: "all" | TTSJobStatus;
}): Promise<PaginatedResult<AdminUsageJobRecord>> {
  const page = Math.max(1, Math.floor(options.page ?? 1));
  const pageSize = Math.min(100, Math.max(5, Math.floor(options.pageSize ?? 25)));
  const offset = (page - 1) * pageSize;

  if (!(await isD1Configured())) {
    return { items: [], total: 0, page, pageSize, totalPages: 1 };
  }

  const whereClauses: string[] = [];
  const params: unknown[] = [];

  if (options.provider && options.provider !== "all") {
    whereClauses.push("j.provider = ?");
    params.push(options.provider);
  }

  if (options.status && options.status !== "all") {
    whereClauses.push("j.status = ?");
    params.push(options.status);
  }

  const q = options.search?.trim();
  if (q) {
    const like = `%${q.toLowerCase()}%`;
    whereClauses.push(
      "(lower(COALESCE(u.email, '')) LIKE ? OR lower(COALESCE(j.voice_name, '')) LIKE ? OR lower(j.voice_id) LIKE ? OR lower(COALESCE(j.text_preview, '')) LIKE ?)"
    );
    params.push(like, like, like, like);
  }

  const whereSql =
    whereClauses.length > 0 ? `WHERE ${whereClauses.join(" AND ")}` : "";

  const countRes = await executeD1Query(
    `SELECT COUNT(*) AS total
     FROM tts_jobs j
     LEFT JOIN users u ON u.id = j.user_id
     ${whereSql}`,
    params
  );
  const total = Number(countRes.results[0]?.total ?? 0);

  const listRes = await executeD1Query(
    `SELECT
       j.id,
       j.user_id,
       j.provider,
       j.voice_id,
       j.voice_name,
       j.text_preview,
       j.char_count,
       j.credits_charged,
       j.audio_url,
       j.cache_hit,
       j.status,
       j.error_message,
       j.created_at,
       u.email AS user_email,
       u.full_name AS user_name
     FROM tts_jobs j
     LEFT JOIN users u ON u.id = j.user_id
     ${whereSql}
     ORDER BY j.created_at DESC
     LIMIT ? OFFSET ?`,
    [...params, pageSize, offset]
  );

  const items: AdminUsageJobRecord[] = listRes.results.map((row) => ({
    id: String(row.id),
    user_id: (row.user_id as string | null) ?? null,
    user_email: (row.user_email as string | null) ?? null,
    user_name: (row.user_name as string | null) ?? null,
    provider: (row.provider === "breeze"
      ? "breeze"
      : row.provider === "mimo"
        ? "mimo"
        : row.provider === "opensource"
          ? "opensource"
          : "google") as TTSProviderName,
    voice_id: String(row.voice_id),
    voice_name: (row.voice_name as string | null) ?? null,
    text_preview: (row.text_preview as string | null) ?? null,
    char_count: Number(row.char_count ?? 0),
    credits_charged: Number(row.credits_charged ?? 0),
    audio_url: (row.audio_url as string | null) ?? null,
    cache_hit: Boolean(Number(row.cache_hit ?? 0)),
    status: (row.status as TTSJobStatus) ?? "pending",
    error_message: (row.error_message as string | null) ?? null,
    created_at: String(row.created_at),
  }));

  return {
    items,
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

export interface AdminFeedbackRecord {
  id: string;
  user_id: string | null;
  user_email: string | null;
  contact_email: string | null;
  rating: number;
  worked_well: boolean;
  needs: string[];
  comment: string | null;
  provider: string | null;
  voice_id: string | null;
  voice_name: string | null;
  char_count: number;
  is_browser_local: boolean;
  locale: string;
  page_path: string | null;
  created_at: string;
}

export interface AdminFeedbackSummary {
  totalCount: number;
  avgRating: number;
  workedWellRate: number;
  topNeeds: Array<{ id: string; count: number }>;
}

export interface AdminFeedbackPageResult
  extends PaginatedResult<AdminFeedbackRecord> {
  summary: AdminFeedbackSummary;
}

export async function getAdminFeedbackList(options: {
  page?: number;
  pageSize?: number;
  search?: string;
  rating?: number;
}): Promise<AdminFeedbackPageResult> {
  const page = Math.max(1, Math.floor(options.page ?? 1));
  const pageSize = Math.min(100, Math.max(5, Math.floor(options.pageSize ?? 20)));
  const offset = (page - 1) * pageSize;

  if (!(await isD1Configured())) {
    return {
      items: [],
      total: 0,
      page,
      pageSize,
      totalPages: 1,
      summary: {
        totalCount: 0,
        avgRating: 0,
        workedWellRate: 0,
        topNeeds: [],
      },
    };
  }

  try {
    const whereClauses: string[] = [];
    const params: unknown[] = [];

    if (typeof options.rating === "number" && options.rating >= 1 && options.rating <= 5) {
      whereClauses.push("f.rating = ?");
      params.push(options.rating);
    }

    const q = options.search?.trim();
    if (q) {
      const like = `%${q.toLowerCase()}%`;
      whereClauses.push(
        "(lower(COALESCE(f.comment, '')) LIKE ? OR lower(COALESCE(f.contact_email, '')) LIKE ? OR lower(COALESCE(u.email, '')) LIKE ? OR lower(COALESCE(f.voice_name, '')) LIKE ? OR lower(COALESCE(f.voice_id, '')) LIKE ?)"
      );
      params.push(like, like, like, like, like);
    }

    const whereSql =
      whereClauses.length > 0 ? `WHERE ${whereClauses.join(" AND ")}` : "";

    const [countRes, summaryRes, needsRes, listRes] = await Promise.all([
      executeD1Query(
        `SELECT COUNT(*) AS total
         FROM usability_feedback f
         LEFT JOIN users u ON u.id = f.user_id
         ${whereSql}`,
        params
      ),
      executeD1Query(
        `SELECT
           COUNT(*) AS total_count,
           AVG(rating) AS avg_rating,
           AVG(worked_well) AS worked_well_rate
         FROM usability_feedback`,
        []
      ),
      executeD1Query(
        `SELECT needs_json FROM usability_feedback ORDER BY created_at DESC LIMIT 500`,
        []
      ),
      executeD1Query(
        `SELECT
           f.id,
           f.user_id,
           u.email AS user_email,
           f.contact_email,
           f.rating,
           f.worked_well,
           f.needs_json,
           f.comment,
           f.provider,
           f.voice_id,
           f.voice_name,
           f.char_count,
           f.is_browser_local,
           f.locale,
           f.page_path,
           f.created_at
         FROM usability_feedback f
         LEFT JOIN users u ON u.id = f.user_id
         ${whereSql}
         ORDER BY f.created_at DESC
         LIMIT ? OFFSET ?`,
        [...params, pageSize, offset]
      ),
    ]);

    const total = Number(countRes.results[0]?.total ?? 0);
    const sRow = summaryRes.results[0];
    const totalCount = Number(sRow?.total_count ?? 0);
    const avgRating = Number(sRow?.avg_rating ?? 0);
    const workedWellRate = Number(sRow?.worked_well_rate ?? 0);

    const needCounts = new Map<string, number>();
    for (const row of needsRes.results) {
      try {
        const parsed = JSON.parse(String(row.needs_json || "[]"));
        if (Array.isArray(parsed)) {
          for (const tag of parsed) {
            if (typeof tag === "string" && tag) {
              needCounts.set(tag, (needCounts.get(tag) ?? 0) + 1);
            }
          }
        }
      } catch {
        // ignore malformed row
      }
    }

    const topNeeds = Array.from(needCounts.entries())
      .map(([id, count]) => ({ id, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);

    const items: AdminFeedbackRecord[] = listRes.results.map((row) => {
      let needs: string[] = [];
      try {
        const parsed = JSON.parse(String(row.needs_json || "[]"));
        if (Array.isArray(parsed)) {
          needs = parsed.filter((v): v is string => typeof v === "string");
        }
      } catch {
        needs = [];
      }
      return {
        id: String(row.id),
        user_id: (row.user_id as string | null) ?? null,
        user_email: (row.user_email as string | null) ?? null,
        contact_email: (row.contact_email as string | null) ?? null,
        rating: Number(row.rating ?? 5),
        worked_well: Boolean(Number(row.worked_well ?? 1)),
        needs,
        comment: (row.comment as string | null) ?? null,
        provider: (row.provider as string | null) ?? null,
        voice_id: (row.voice_id as string | null) ?? null,
        voice_name: (row.voice_name as string | null) ?? null,
        char_count: Number(row.char_count ?? 0),
        is_browser_local: Boolean(Number(row.is_browser_local ?? 0)),
        locale: String(row.locale ?? "zh"),
        page_path: (row.page_path as string | null) ?? null,
        created_at: String(row.created_at),
      };
    });

    return {
      items,
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
      summary: {
        totalCount,
        avgRating: Number.isFinite(avgRating) ? Number(avgRating.toFixed(2)) : 0,
        workedWellRate: Number.isFinite(workedWellRate)
          ? Math.round(workedWellRate * 100)
          : 0,
        topNeeds,
      },
    };
  } catch (err) {
    console.warn("[admin] getAdminFeedbackList fallback (table may not exist yet):", err);
    return {
      items: [],
      total: 0,
      page,
      pageSize,
      totalPages: 1,
      summary: {
        totalCount: 0,
        avgRating: 0,
        workedWellRate: 0,
        topNeeds: [],
      },
    };
  }
}

export type AdminErrorLogStatus = "open" | "resolved" | "ignored";
export type AdminErrorLogSeverity = "warning" | "error" | "fatal";

export interface AdminErrorLogRecord {
  id: string;
  fingerprint: string;
  source: string;
  severity: AdminErrorLogSeverity;
  message: string;
  stack: string | null;
  page_url: string | null;
  page_path: string | null;
  component: string | null;
  voice_id: string | null;
  provider: string | null;
  locale: string | null;
  user_id: string | null;
  user_email: string | null;
  user_agent: string | null;
  viewport: string | null;
  metadata: Record<string, unknown>;
  status: AdminErrorLogStatus;
  created_at: string;
}

export interface AdminErrorLogSummary {
  totalCount: number;
  last24hCount: number;
  openCount: number;
  fatalCount: number;
  topSources: Array<{ source: string; count: number }>;
}

export interface AdminErrorLogPageResult
  extends PaginatedResult<AdminErrorLogRecord> {
  summary: AdminErrorLogSummary;
}

export async function getAdminErrorLogs(options: {
  page?: number;
  pageSize?: number;
  search?: string;
  source?: string;
  severity?: string;
  status?: string;
}): Promise<AdminErrorLogPageResult> {
  const page = Math.max(1, Math.floor(options.page ?? 1));
  const pageSize = Math.min(100, Math.max(5, Math.floor(options.pageSize ?? 25)));
  const offset = (page - 1) * pageSize;

  if (!(await isD1Configured())) {
    return {
      items: [],
      total: 0,
      page,
      pageSize,
      totalPages: 1,
      summary: {
        totalCount: 0,
        last24hCount: 0,
        openCount: 0,
        fatalCount: 0,
        topSources: [],
      },
    };
  }

  try {
    const whereClauses: string[] = [];
    const params: unknown[] = [];

    if (options.source && options.source !== "all") {
      whereClauses.push("e.source = ?");
      params.push(options.source);
    }
    if (
      options.severity &&
      (options.severity === "warning" ||
        options.severity === "error" ||
        options.severity === "fatal")
    ) {
      whereClauses.push("e.severity = ?");
      params.push(options.severity);
    }
    if (
      options.status &&
      (options.status === "open" ||
        options.status === "resolved" ||
        options.status === "ignored")
    ) {
      whereClauses.push("e.status = ?");
      params.push(options.status);
    }

    const q = options.search?.trim();
    if (q) {
      const like = `%${q.toLowerCase()}%`;
      whereClauses.push(
        "(lower(e.message) LIKE ? OR lower(COALESCE(e.stack, '')) LIKE ? OR lower(COALESCE(e.page_path, '')) LIKE ? OR lower(COALESCE(e.voice_id, '')) LIKE ? OR lower(COALESCE(e.user_email, '')) LIKE ? OR lower(COALESCE(e.component, '')) LIKE ?)"
      );
      params.push(like, like, like, like, like, like);
    }

    const whereSql =
      whereClauses.length > 0 ? `WHERE ${whereClauses.join(" AND ")}` : "";
    const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

    const [countRes, summaryRes, sourcesRes, listRes] = await Promise.all([
      executeD1Query(
        `SELECT COUNT(*) AS total FROM client_error_logs e ${whereSql}`,
        params
      ),
      executeD1Query(
        `SELECT
           COUNT(*) AS total_count,
           SUM(CASE WHEN created_at >= ? THEN 1 ELSE 0 END) AS last_24h_count,
           SUM(CASE WHEN status = 'open' THEN 1 ELSE 0 END) AS open_count,
           SUM(CASE WHEN severity = 'fatal' AND status = 'open' THEN 1 ELSE 0 END) AS fatal_count
         FROM client_error_logs`,
        [since24h]
      ),
      executeD1Query(
        `SELECT source, COUNT(*) AS cnt
         FROM client_error_logs
         WHERE status = 'open'
         GROUP BY source
         ORDER BY cnt DESC
         LIMIT 8`,
        []
      ),
      executeD1Query(
        `SELECT
           e.id,
           e.fingerprint,
           e.source,
           e.severity,
           e.message,
           e.stack,
           e.page_url,
           e.page_path,
           e.component,
           e.voice_id,
           e.provider,
           e.locale,
           e.user_id,
           e.user_email,
           e.user_agent,
           e.viewport,
           e.metadata_json,
           e.status,
           e.created_at
         FROM client_error_logs e
         ${whereSql}
         ORDER BY e.created_at DESC
         LIMIT ? OFFSET ?`,
        [...params, pageSize, offset]
      ),
    ]);

    const total = Number(countRes.results[0]?.total ?? 0);
    const sRow = summaryRes.results[0];

    const items: AdminErrorLogRecord[] = listRes.results.map((row) => {
      let metadata: Record<string, unknown> = {};
      try {
        const parsed = JSON.parse(String(row.metadata_json || "{}"));
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          metadata = parsed as Record<string, unknown>;
        }
      } catch {
        metadata = {};
      }

      return {
        id: String(row.id),
        fingerprint: String(row.fingerprint),
        source: String(row.source),
        severity: (row.severity === "fatal"
          ? "fatal"
          : row.severity === "warning"
            ? "warning"
            : "error") as AdminErrorLogSeverity,
        message: String(row.message),
        stack: (row.stack as string | null) ?? null,
        page_url: (row.page_url as string | null) ?? null,
        page_path: (row.page_path as string | null) ?? null,
        component: (row.component as string | null) ?? null,
        voice_id: (row.voice_id as string | null) ?? null,
        provider: (row.provider as string | null) ?? null,
        locale: (row.locale as string | null) ?? null,
        user_id: (row.user_id as string | null) ?? null,
        user_email: (row.user_email as string | null) ?? null,
        user_agent: (row.user_agent as string | null) ?? null,
        viewport: (row.viewport as string | null) ?? null,
        metadata,
        status: (row.status === "resolved"
          ? "resolved"
          : row.status === "ignored"
            ? "ignored"
            : "open") as AdminErrorLogStatus,
        created_at: String(row.created_at),
      };
    });

    return {
      items,
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
      summary: {
        totalCount: Number(sRow?.total_count ?? 0),
        last24hCount: Number(sRow?.last_24h_count ?? 0),
        openCount: Number(sRow?.open_count ?? 0),
        fatalCount: Number(sRow?.fatal_count ?? 0),
        topSources: sourcesRes.results.map((r) => ({
          source: String(r.source),
          count: Number(r.cnt ?? 0),
        })),
      },
    };
  } catch (err) {
    console.warn("[admin] getAdminErrorLogs fallback (table may not exist yet):", err);
    return {
      items: [],
      total: 0,
      page,
      pageSize,
      totalPages: 1,
      summary: {
        totalCount: 0,
        last24hCount: 0,
        openCount: 0,
        fatalCount: 0,
        topSources: [],
      },
    };
  }
}

export async function updateAdminErrorLogStatus(params: {
  id?: string;
  fingerprint?: string;
  status: AdminErrorLogStatus;
}): Promise<{ updated: number }> {
  if (!(await isD1Configured())) return { updated: 0 };

  if (params.fingerprint) {
    const res = await executeD1Query(
      `UPDATE client_error_logs SET status = ? WHERE fingerprint = ?`,
      [params.status, params.fingerprint]
    );
    return { updated: res.changes };
  }

  if (params.id) {
    const res = await executeD1Query(
      `UPDATE client_error_logs SET status = ? WHERE id = ?`,
      [params.status, params.id]
    );
    return { updated: res.changes };
  }

  return { updated: 0 };
}


