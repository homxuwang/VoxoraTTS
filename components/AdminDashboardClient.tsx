"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Bug,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Coins,
  CreditCard,
  Database,
  ExternalLink,
  Loader2,
  Lock,
  MessageSquareHeart,
  RefreshCw,
  Search,
  Server,
  Shield,
  Sparkles,
  Star,
  ThumbsUp,
  TrendingUp,
  Users,
  Volume2,
  XCircle,
} from "lucide-react";
import type {
  AdminErrorLogPageResult,
  AdminErrorLogStatus,
  AdminFeedbackPageResult,
  AdminOverviewData,
  AdminPaymentRecord,
  AdminUsageJobRecord,
  AdminUserSummary,
  PaginatedResult,
} from "@/lib/db/admin";
import { getFeedbackNeedLabel } from "@/lib/feedback";
import type { CreditTransactionType, UserTier } from "@/types/database";
import { useAuth } from "./AuthProvider";
import { useLanguage } from "./LanguageProvider";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./ui/tabs";

function formatNumber(n: number): string {
  return new Intl.NumberFormat("en-US").format(Math.round(n));
}

function formatUsd(cents: number | null | undefined): string {
  if (typeof cents !== "number" || !Number.isFinite(cents)) return "—";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: cents % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(cents / 100);
}

function formatDateTime(iso: string | null | undefined, locale: "zh" | "en"): string {
  if (!iso) return "—";
  try {
    return new Intl.DateTimeFormat(locale === "zh" ? "zh-CN" : "en-US", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function formatShortDay(ymd: string): string {
  return ymd.slice(5); // MM-DD
}

const PROVIDER_LABELS: Record<string, string> = {
  google: "Google Cloud",
  opensource: "Open-Source",
  mimo: "Xiaomi MiMo",
  breeze: "BreezeBlue",
};

type TrendMetric = "jobs" | "newUsers" | "chars" | "purchases";

export function AdminDashboardClient({
  initialOverview,
  initialAuthorized,
  adminConfigured,
  currentUserEmail,
}: {
  initialOverview: AdminOverviewData | null;
  initialAuthorized: boolean;
  adminConfigured: boolean;
  currentUserEmail: string | null;
}) {
  const { user, isAdmin, loading: authLoading, openAuthModal } = useAuth();
  const { locale } = useLanguage();
  const isZh = locale === "zh";

  const authorized = initialAuthorized || isAdmin;

  const [activeTab, setActiveTab] = useState<string>("overview");
  const [overview, setOverview] = useState<AdminOverviewData | null>(
    initialOverview
  );
  const [overviewLoading, setOverviewLoading] = useState(false);
  const [overviewError, setOverviewError] = useState<string | null>(null);
  const [trendMetric, setTrendMetric] = useState<TrendMetric>("jobs");

  // Users tab state
  const [usersData, setUsersData] =
    useState<PaginatedResult<AdminUserSummary> | null>(null);
  const [usersLoading, setUsersLoading] = useState(false);
  const [usersPage, setUsersPage] = useState(1);
  const [usersSearch, setUsersSearch] = useState("");
  const [usersTier, setUsersTier] = useState<"all" | "pro" | "free">("all");
  const [usersAuth, setUsersAuth] = useState<
    "all" | "google" | "github" | "email"
  >("all");

  // Credit adjustment modal state
  const [adjustTarget, setAdjustTarget] = useState<AdminUserSummary | null>(
    null
  );
  const [adjustDelta, setAdjustDelta] = useState("100");
  const [adjustReason, setAdjustReason] = useState("");
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Payments tab state
  const [paymentsData, setPaymentsData] =
    useState<PaginatedResult<AdminPaymentRecord> | null>(null);
  const [paymentsLoading, setPaymentsLoading] = useState(false);
  const [paymentsPage, setPaymentsPage] = useState(1);
  const [paymentsSearch, setPaymentsSearch] = useState("");
  const [paymentsType, setPaymentsType] = useState<
    "all" | CreditTransactionType
  >("purchase");

  // Usage tab state
  const [usageData, setUsageData] =
    useState<PaginatedResult<AdminUsageJobRecord> | null>(null);
  const [usageLoading, setUsageLoading] = useState(false);
  const [usagePage, setUsagePage] = useState(1);
  const [usageSearch, setUsageSearch] = useState("");
  const [usageProvider, setUsageProvider] = useState<string>("all");
  const [usageStatus, setUsageStatus] = useState<string>("all");

  // Feedback tab state
  const [feedbackData, setFeedbackData] =
    useState<AdminFeedbackPageResult | null>(null);
  const [feedbackLoading, setFeedbackLoading] = useState(false);
  const [feedbackPage, setFeedbackPage] = useState(1);
  const [feedbackSearch, setFeedbackSearch] = useState("");
  const [feedbackRating, setFeedbackRating] = useState<string>("all");

  // Error logs tab state
  const [errorsData, setErrorsData] = useState<AdminErrorLogPageResult | null>(
    null
  );
  const [errorsLoading, setErrorsLoading] = useState(false);
  const [errorsPage, setErrorsPage] = useState(1);
  const [errorsSearch, setErrorsSearch] = useState("");
  const [errorsSource, setErrorsSource] = useState<string>("all");
  const [errorsSeverity, setErrorsSeverity] = useState<string>("all");
  const [errorsStatus, setErrorsStatus] = useState<string>("open");
  const [expandedErrorId, setExpandedErrorId] = useState<string | null>(null);
  const [errorBusyId, setErrorBusyId] = useState<string | null>(null);
  const [voiceNameMap, setVoiceNameMap] = useState<Record<string, string>>({});

  useEffect(() => {
    let active = true;
    fetch("/api/voices")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { voices?: Array<{ id?: string; name?: string }> } | null) => {
        if (!active || !Array.isArray(data?.voices)) return;
        const map: Record<string, string> = {};
        for (const v of data.voices) {
          if (v?.id && v?.name) {
            map[v.id] = v.name;
          }
        }
        setVoiceNameMap(map);
      })
      .catch(() => {
        // Non-fatal: fall back to stored voice_name or raw voice_id
      });
    return () => {
      active = false;
    };
  }, []);

  const resolveVoiceName = useCallback(
    (voiceId?: string | null, storedName?: string | null): string => {
      if (storedName && storedName !== voiceId) return storedName;
      if (voiceId && voiceNameMap[voiceId]) return voiceNameMap[voiceId];
      return storedName || voiceId || "—";
    },
    [voiceNameMap]
  );

  const fetchOverview = useCallback(async () => {
    setOverviewLoading(true);
    setOverviewError(null);
    try {
      const res = await fetch("/api/admin/overview?days=14", {
        cache: "no-store",
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || `HTTP ${res.status}`);
      }
      const data = (await res.json()) as AdminOverviewData;
      setOverview(data);
    } catch (err) {
      setOverviewError(
        err instanceof Error ? err.message : "Failed to load overview"
      );
    } finally {
      setOverviewLoading(false);
    }
  }, []);

  const fetchUsers = useCallback(
    async (pageOverride?: number) => {
      setUsersLoading(true);
      try {
        const p = pageOverride ?? usersPage;
        const params = new URLSearchParams({
          page: String(p),
          pageSize: "20",
          tier: usersTier,
          auth: usersAuth,
        });
        if (usersSearch.trim()) params.set("search", usersSearch.trim());
        const res = await fetch(`/api/admin/users?${params.toString()}`, {
          cache: "no-store",
        });
        if (res.ok) {
          const data =
            (await res.json()) as PaginatedResult<AdminUserSummary>;
          setUsersData(data);
        }
      } finally {
        setUsersLoading(false);
      }
    },
    [usersPage, usersTier, usersAuth, usersSearch]
  );

  const fetchPayments = useCallback(
    async (pageOverride?: number) => {
      setPaymentsLoading(true);
      try {
        const p = pageOverride ?? paymentsPage;
        const params = new URLSearchParams({
          page: String(p),
          pageSize: "25",
          type: paymentsType,
        });
        if (paymentsSearch.trim()) params.set("search", paymentsSearch.trim());
        const res = await fetch(`/api/admin/payments?${params.toString()}`, {
          cache: "no-store",
        });
        if (res.ok) {
          const data =
            (await res.json()) as PaginatedResult<AdminPaymentRecord>;
          setPaymentsData(data);
        }
      } finally {
        setPaymentsLoading(false);
      }
    },
    [paymentsPage, paymentsType, paymentsSearch]
  );

  const fetchUsage = useCallback(
    async (pageOverride?: number) => {
      setUsageLoading(true);
      try {
        const p = pageOverride ?? usagePage;
        const params = new URLSearchParams({
          page: String(p),
          pageSize: "25",
          provider: usageProvider,
          status: usageStatus,
        });
        if (usageSearch.trim()) params.set("search", usageSearch.trim());
        const res = await fetch(`/api/admin/usage?${params.toString()}`, {
          cache: "no-store",
        });
        if (res.ok) {
          const data =
            (await res.json()) as PaginatedResult<AdminUsageJobRecord>;
          setUsageData(data);
        }
      } finally {
        setUsageLoading(false);
      }
    },
    [usagePage, usageProvider, usageStatus, usageSearch]
  );

  const fetchFeedback = useCallback(
    async (pageOverride?: number) => {
      setFeedbackLoading(true);
      try {
        const p = pageOverride ?? feedbackPage;
        const params = new URLSearchParams({
          page: String(p),
          pageSize: "20",
          rating: feedbackRating,
        });
        if (feedbackSearch.trim()) params.set("search", feedbackSearch.trim());
        const res = await fetch(`/api/admin/feedback?${params.toString()}`, {
          cache: "no-store",
        });
        if (res.ok) {
          const data = (await res.json()) as AdminFeedbackPageResult;
          setFeedbackData(data);
        }
      } finally {
        setFeedbackLoading(false);
      }
    },
    [feedbackPage, feedbackRating, feedbackSearch]
  );

  const fetchErrors = useCallback(
    async (pageOverride?: number) => {
      setErrorsLoading(true);
      try {
        const p = pageOverride ?? errorsPage;
        const params = new URLSearchParams({
          page: String(p),
          pageSize: "25",
          source: errorsSource,
          severity: errorsSeverity,
          status: errorsStatus,
        });
        if (errorsSearch.trim()) params.set("search", errorsSearch.trim());
        const res = await fetch(`/api/admin/errors?${params.toString()}`, {
          cache: "no-store",
        });
        if (res.ok) {
          const data = (await res.json()) as AdminErrorLogPageResult;
          setErrorsData(data);
        }
      } finally {
        setErrorsLoading(false);
      }
    },
    [errorsPage, errorsSource, errorsSeverity, errorsStatus, errorsSearch]
  );

  const handleUpdateErrorStatus = async (params: {
    id?: string;
    fingerprint?: string;
    status: AdminErrorLogStatus;
  }) => {
    const busyKey = params.id || params.fingerprint || "batch";
    setErrorBusyId(busyKey);
    try {
      const res = await fetch("/api/admin/errors", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(params),
      });
      if (res.ok) {
        await fetchErrors();
      }
    } finally {
      setErrorBusyId(null);
    }
  };

  // Initial load when authorized on client after sign-in
  useEffect(() => {
    if (authorized && !overview && !overviewLoading) {
      void fetchOverview();
    }
  }, [authorized, overview, overviewLoading, fetchOverview]);

  // Lazy load tab data when switching tabs or pagination/filters change
  useEffect(() => {
    if (!authorized) return;
    if (activeTab === "users") {
      void fetchUsers();
    } else if (activeTab === "payments") {
      void fetchPayments();
    } else if (activeTab === "usage") {
      void fetchUsage();
    } else if (activeTab === "feedback") {
      void fetchFeedback();
    } else if (activeTab === "errors") {
      void fetchErrors();
    }
  }, [
    authorized,
    activeTab,
    fetchUsers,
    fetchPayments,
    fetchUsage,
    fetchFeedback,
    fetchErrors,
  ]);

  const handleRefreshAll = async () => {
    await fetchOverview();
    if (activeTab === "users") await fetchUsers();
    if (activeTab === "payments") await fetchPayments();
    if (activeTab === "usage") await fetchUsage();
    if (activeTab === "feedback") await fetchFeedback();
    if (activeTab === "errors") await fetchErrors();
  };

  const handleSubmitCreditAdjustment = async () => {
    if (!adjustTarget) return;
    const parsedDelta = Number.parseInt(adjustDelta, 10);
    if (!Number.isInteger(parsedDelta) || parsedDelta === 0) {
      setActionNotice({
        type: "error",
        text: isZh
          ? "请输入非零整数积分变更值（例如 100 或 -50）。"
          : "Enter a non-zero integer credit delta (e.g. 100 or -50).",
      });
      return;
    }

    setActionBusyId(adjustTarget.id);
    setActionNotice(null);
    try {
      const res = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "adjust_credits",
          userId: adjustTarget.id,
          delta: parsedDelta,
          reason: adjustReason.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Update failed");
      }
      setActionNotice({
        type: "success",
        text: isZh
          ? `已为 ${adjustTarget.email || adjustTarget.id} 调整 ${parsedDelta > 0 ? `+${parsedDelta}` : parsedDelta} 积分。`
          : `Adjusted credits by ${parsedDelta > 0 ? `+${parsedDelta}` : parsedDelta} for ${adjustTarget.email || adjustTarget.id}.`,
      });
      setAdjustTarget(null);
      setAdjustReason("");
      await Promise.all([fetchUsers(), fetchOverview()]);
    } catch (err) {
      setActionNotice({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to adjust credits",
      });
    } finally {
      setActionBusyId(null);
    }
  };

  const handleToggleUserTier = async (target: AdminUserSummary) => {
    const nextTier: UserTier = target.tier === "pro" ? "free" : "pro";
    setActionBusyId(target.id);
    setActionNotice(null);
    try {
      const res = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "set_tier",
          userId: target.id,
          tier: nextTier,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Update failed");
      }
      setActionNotice({
        type: "success",
        text: isZh
          ? `已将 ${target.email || target.id} 等级切换为 ${nextTier.toUpperCase()}。`
          : `Updated ${target.email || target.id} tier to ${nextTier.toUpperCase()}.`,
      });
      await Promise.all([fetchUsers(), fetchOverview()]);
    } catch (err) {
      setActionNotice({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to update tier",
      });
    } finally {
      setActionBusyId(null);
    }
  };

  // ---------------------------------------------------------------------------
  // Guard States: Loading / Unauthenticated / Unconfigured / Forbidden
  // ---------------------------------------------------------------------------
  if (authLoading && !initialAuthorized) {
    return (
      <div className="mx-auto flex max-w-5xl items-center justify-center px-4 py-24 text-[#5d6865]">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" />
        {isZh ? "正在验证管理员身份..." : "Verifying admin session..."}
      </div>
    );
  }

  if (!user && !initialAuthorized) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center">
        <div className="studio-surface rounded-2xl p-9">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#0e1b1a] text-teal-300 shadow-xs">
            <Lock className="h-5 w-5" />
          </span>
          <h1 className="mt-4 text-xl font-bold text-[#0e1413]">
            {isZh ? "需要管理员登录" : "Admin Sign-In Required"}
          </h1>
          <p className="mt-2 text-sm text-[#5d6865]">
            {isZh
              ? "请使用配置在 ADMIN_EMAILS 环境变量中的管理员账号登录以访问后台数据。"
              : "Sign in with an email listed in the ADMIN_EMAILS environment variable to access operations metrics."}
          </p>
          <Button
            className="mt-6"
            onClick={() => openAuthModal("login", "/admin")}
          >
            {isZh ? "登录管理员账号" : "Sign In"}
          </Button>
        </div>
      </div>
    );
  }

  if (!authorized) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <div className="studio-surface rounded-2xl p-9">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-amber-50 text-amber-700 border border-amber-200">
            <Shield className="h-5 w-5" />
          </span>
          <h1 className="mt-4 text-xl font-bold text-[#0e1413]">
            {!adminConfigured
              ? isZh
                ? "尚未配置管理员白名单"
                : "Admin Allowlist Not Configured"
              : isZh
                ? "无权访问管理后台"
                : "Access Denied"}
          </h1>
          <p className="mt-2 text-sm text-[#5d6865]">
            {!adminConfigured
              ? isZh
                ? "请在环境变量中设置 ADMIN_EMAILS（支持英文逗号分隔多个管理员邮箱），然后重启或重新部署。"
                : "Set the ADMIN_EMAILS environment variable (comma-separated admin emails) in .env.local or Cloudflare Workers Secrets."
              : isZh
                ? `当前登录账号（${user?.email || currentUserEmail || "未知"}）不在 ADMIN_EMAILS 白名单中。`
                : `Your signed-in account (${user?.email || currentUserEmail || "unknown"}) is not in ADMIN_EMAILS.`}
          </p>
          <div className="mt-5 rounded-xl border border-[#e3e6e2] bg-[#f6f7f5] p-3.5 text-left font-mono text-xs text-[#2b3634]">
            ADMIN_EMAILS=&quot;{user?.email || currentUserEmail || "you@example.com"}&quot;
          </div>
        </div>
      </div>
    );
  }

  const u = overview?.users;
  const p = overview?.payments;
  const usg = overview?.usage;
  const cacheRate =
    usg && usg.totalJobs > 0
      ? ((usg.cacheHits / usg.totalJobs) * 100).toFixed(1)
      : "0.0";
  const successRate =
    usg && usg.totalJobs > 0
      ? ((usg.completedJobs / usg.totalJobs) * 100).toFixed(1)
      : "100.0";

  const trendPoints = overview?.dailyTrend ?? [];
  const maxTrendVal = Math.max(
    1,
    ...trendPoints.map((pt) => pt[trendMetric])
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Header Bar */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#0e1b1a] text-teal-300 shadow-xs">
              <Shield className="h-4 w-4" />
            </span>
            <h1 className="text-2xl font-bold tracking-tight text-[#0e1413]">
              {isZh ? "VoxoraTTS 管理后台" : "VoxoraTTS Admin Console"}
            </h1>
            <Badge variant="free" className="font-mono text-[10px]">
              {overview?.monthKey ?? "—"}
            </Badge>
          </div>
          <p className="mt-1 text-sm text-[#5d6865]">
            {isZh
              ? "实时查看注册用户、Stripe 支付流水、积分账本与 TTS 引擎调用消耗"
              : "Monitor registered users, Stripe payments, credit ledger, and TTS synthesis usage"}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {overview && !overview.dbConfigured && (
            <Badge variant="destructive">
              <Database className="h-3 w-3" />
              {isZh ? "D1 未配置" : "D1 Not Configured"}
            </Badge>
          )}
          <Button asChild variant="outline" size="sm">
            <a href="/admin/funnel">
              {isZh ? "付款犹豫监控" : "Checkout Funnel"}
            </a>
          </Button>
          <Button asChild variant="accent" size="sm">
            <a href="/admin/dubbing">
              {isZh ? "跨境配音试点" : "Dubbing Pilot"}
            </a>
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void handleRefreshAll()}
            disabled={overviewLoading}
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${overviewLoading ? "animate-spin" : ""}`}
            />
            {isZh ? "刷新数据" : "Refresh"}
          </Button>
        </div>
      </div>

      {overviewError && (
        <div className="mt-4 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{overviewError}</span>
        </div>
      )}

      {actionNotice && (
        <div
          className={`mt-4 flex items-center justify-between gap-2 rounded-xl border px-4 py-3 text-sm ${
            actionNotice.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          <span>{actionNotice.text}</span>
          <button
            type="button"
            className="text-xs underline opacity-80 hover:opacity-100 cursor-pointer"
            onClick={() => setActionNotice(null)}
          >
            {isZh ? "关闭" : "Dismiss"}
          </button>
        </div>
      )}

      {/* Headline KPI Cards */}
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* Users KPI */}
        <div className="studio-surface rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[#5d6865]">
            <span>{isZh ? "注册用户总数" : "Registered Users"}</span>
            <Users className="h-4 w-4 text-teal-700" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-bold tabular-nums text-[#0e1413]">
              {formatNumber(u?.total ?? 0)}
            </span>
            <span className="rounded-full bg-emerald-50 px-2 py-0.5 font-mono text-[11px] font-medium text-emerald-700">
              +{u?.new7d ?? 0} / 7d
            </span>
          </div>
          <div className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1 text-xs text-[#6a7673]">
            <span>
              {isZh ? "今日" : "Today"}:{" "}
              <strong className="font-mono text-[#1b2422]">
                {u?.newToday ?? 0}
              </strong>
            </span>
            <span>
              Pro:{" "}
              <strong className="font-mono text-amber-700">
                {u?.proCount ?? 0}
              </strong>
            </span>
            <span>
              {isZh ? "付费客户" : "Paying"}:{" "}
              <strong className="font-mono text-[#1b2422]">
                {u?.payingCount ?? 0}
              </strong>
            </span>
          </div>
        </div>

        {/* Payments & Revenue KPI */}
        <div className="studio-surface rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[#5d6865]">
            <span>{isZh ? "累计支付营收" : "Total Revenue"}</span>
            <CreditCard className="h-4 w-4 text-amber-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-bold tabular-nums text-[#0e1413]">
              {formatUsd(p?.revenueCents ?? 0)}
            </span>
            <span className="rounded-full bg-amber-50 px-2 py-0.5 font-mono text-[11px] font-medium text-amber-800">
              {formatUsd(p?.revenue30dCents ?? 0)} / 30d
            </span>
          </div>
          <div className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1 text-xs text-[#6a7673]">
            <span>
              {isZh ? "订单数" : "Orders"}:{" "}
              <strong className="font-mono text-[#1b2422]">
                {formatNumber(p?.totalOrders ?? 0)}
              </strong>
            </span>
            <span>
              {isZh ? "售出积分" : "Credits Sold"}:{" "}
              <strong className="font-mono text-[#1b2422]">
                {formatNumber(p?.totalCreditsPurchased ?? 0)}
              </strong>
            </span>
          </div>
        </div>

        {/* TTS Jobs & Chars KPI */}
        <div className="studio-surface rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[#5d6865]">
            <span>{isZh ? "语音合成调用" : "TTS Synthesis Jobs"}</span>
            <Volume2 className="h-4 w-4 text-teal-700" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-bold tabular-nums text-[#0e1413]">
              {formatNumber(usg?.totalJobs ?? 0)}
            </span>
            <span className="rounded-full bg-teal-50 px-2 py-0.5 font-mono text-[11px] font-medium text-teal-800">
              +{usg?.jobsToday ?? 0} {isZh ? "今日" : "today"}
            </span>
          </div>
          <div className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1 text-xs text-[#6a7673]">
            <span>
              {isZh ? "总字符" : "Chars"}:{" "}
              <strong className="font-mono text-[#1b2422]">
                {formatNumber(usg?.totalChars ?? 0)}
              </strong>
            </span>
            <span>
              {isZh ? "消耗积分" : "Credits"}:{" "}
              <strong className="font-mono text-[#1b2422]">
                {formatNumber(usg?.totalCreditsCharged ?? 0)}
              </strong>
            </span>
          </div>
        </div>

        {/* Reliability & Cache KPI */}
        <div className="studio-surface rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[#5d6865]">
            <span>{isZh ? "成功率与缓存命中" : "Success & Cache Rate"}</span>
            <Activity className="h-4 w-4 text-emerald-700" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-bold tabular-nums text-[#0e1413]">
              {successRate}%
            </span>
            <span className="rounded-full bg-[#eef1ee] px-2 py-0.5 font-mono text-[11px] font-medium text-[#3b4744]">
              {isZh ? "缓存" : "Cache"} {cacheRate}%
            </span>
          </div>
          <div className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1 text-xs text-[#6a7673]">
            <span>
              {isZh ? "失败" : "Failed"}:{" "}
              <strong
                className={`font-mono ${(usg?.failedJobs ?? 0) > 0 ? "text-red-600" : "text-[#1b2422]"}`}
              >
                {formatNumber(usg?.failedJobs ?? 0)}
              </strong>
            </span>
            <span>
              {isZh ? "登录/游客" : "Auth/Anon"}:{" "}
              <strong className="font-mono text-[#1b2422]">
                {formatNumber(usg?.authenticatedJobs ?? 0)}/
                {formatNumber(usg?.anonymousJobs ?? 0)}
              </strong>
            </span>
          </div>
        </div>
      </div>

      {/* Main Navigation Tabs */}
      <Tabs
        value={activeTab}
        onValueChange={setActiveTab}
        className="mt-7"
      >
        <TabsList className="w-full justify-start overflow-x-auto sm:w-auto">
          <TabsTrigger value="overview" className="gap-1.5">
            <BarChart3 className="h-3.5 w-3.5" />
            {isZh ? "数据概览" : "Overview"}
          </TabsTrigger>
          <TabsTrigger value="users" className="gap-1.5">
            <Users className="h-3.5 w-3.5" />
            {isZh ? "注册用户" : "Users"}
            {u && (
              <span className="ml-1 font-mono text-[10px] opacity-75">
                ({u.total})
              </span>
            )}
          </TabsTrigger>
          <TabsTrigger value="payments" className="gap-1.5">
            <CreditCard className="h-3.5 w-3.5" />
            {isZh ? "支付情况" : "Payments"}
            {p && (
              <span className="ml-1 font-mono text-[10px] opacity-75">
                ({p.totalOrders})
              </span>
            )}
          </TabsTrigger>
          <TabsTrigger value="usage" className="gap-1.5">
            <Server className="h-3.5 w-3.5" />
            {isZh ? "使用情况" : "Usage & Quota"}
          </TabsTrigger>
          <TabsTrigger value="feedback" className="gap-1.5">
            <MessageSquareHeart className="h-3.5 w-3.5" />
            {isZh ? "用户反馈" : "Feedback"}
            {feedbackData && (
              <span className="ml-1 font-mono text-[10px] opacity-75">
                ({feedbackData.summary.totalCount})
              </span>
            )}
          </TabsTrigger>
          <TabsTrigger value="errors" className="gap-1.5">
            <Bug className="h-3.5 w-3.5" />
            {isZh ? "错误日志" : "Error Logs"}
            {errorsData && errorsData.summary.openCount > 0 && (
              <span className="ml-1 rounded-full bg-red-500/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-red-700">
                {errorsData.summary.openCount}
              </span>
            )}
          </TabsTrigger>
        </TabsList>

        {/* ================================================================= */}
        {/* TAB 1: OVERVIEW                                                   */}
        {/* ================================================================= */}
        <TabsContent value="overview" className="mt-5 space-y-6">
          {/* 14-Day Daily Trend Chart */}
          <div className="studio-surface rounded-2xl p-5 sm:p-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="flex items-center gap-2 text-base font-semibold text-[#0e1413]">
                  <TrendingUp className="h-4 w-4 text-teal-700" />
                  {isZh ? "近 14 天趋势（UTC）" : "14-Day Daily Trend (UTC)"}
                </h2>
                <p className="text-xs text-[#6a7673]">
                  {isZh
                    ? "点击右侧指标切换每日新增用户、合成次数、字符数与支付订单"
                    : "Switch metric to inspect daily signups, TTS jobs, characters, and purchases"}
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { key: "jobs", label: isZh ? "合成次数" : "TTS Jobs" },
                    { key: "newUsers", label: isZh ? "新增用户" : "New Users" },
                    { key: "chars", label: isZh ? "合成字符" : "Characters" },
                    { key: "purchases", label: isZh ? "支付订单" : "Purchases" },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setTrendMetric(item.key)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                      trendMetric === item.key
                        ? "bg-[#0e1b1a] text-white"
                        : "bg-[#eef1ee] text-[#515d5a] hover:bg-[#e3e7e3]"
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-6 grid grid-cols-14 gap-1.5 sm:gap-2 items-end h-44 pt-4">
              {trendPoints.map((pt) => {
                const val = pt[trendMetric];
                const heightPct = Math.max(
                  val > 0 ? 10 : 3,
                  Math.round((val / maxTrendVal) * 100)
                );
                return (
                  <div
                    key={pt.date}
                    className="group flex h-full flex-col items-center justify-end gap-1.5"
                    title={`${pt.date}: ${formatNumber(val)}`}
                  >
                    <span className="font-mono text-[10px] text-[#5d6865] opacity-80 group-hover:font-semibold group-hover:text-[#0e1413]">
                      {val > 0
                        ? val >= 1000
                          ? `${(val / 1000).toFixed(1)}k`
                          : val
                        : ""}
                    </span>
                    <div className="relative flex w-full flex-1 items-end">
                      <div
                        className={`w-full rounded-t-md transition-all duration-300 ${
                          val > 0
                            ? trendMetric === "purchases"
                              ? "bg-amber-500/85 group-hover:bg-amber-600"
                              : "bg-teal-600/85 group-hover:bg-teal-700"
                            : "bg-[#e8ece8]"
                        }`}
                        style={{ height: `${heightPct}%` }}
                      />
                    </div>
                    <span className="font-mono text-[9.5px] text-[#6a7673]">
                      {formatShortDay(pt.date)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Auth Breakdown + Provider Breakdown */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Registration Channels & Credits Pool */}
            <div className="studio-surface rounded-2xl p-5 sm:p-6">
              <h2 className="text-base font-semibold text-[#0e1413]">
                {isZh ? "用户注册渠道与积分池" : "Signup Channels & Credit Pool"}
              </h2>
              <div className="mt-4 grid grid-cols-3 gap-3">
                <div className="rounded-xl border border-[#e3e6e2] bg-[#f8f9f8] p-3.5">
                  <div className="text-xs text-[#6a7673]">Google OAuth</div>
                  <div className="mt-1 font-mono text-xl font-bold text-[#0e1413]">
                    {formatNumber(u?.googleCount ?? 0)}
                  </div>
                </div>
                <div className="rounded-xl border border-[#e3e6e2] bg-[#f8f9f8] p-3.5">
                  <div className="text-xs text-[#6a7673]">GitHub OAuth</div>
                  <div className="mt-1 font-mono text-xl font-bold text-[#0e1413]">
                    {formatNumber(u?.githubCount ?? 0)}
                  </div>
                </div>
                <div className="rounded-xl border border-[#e3e6e2] bg-[#f8f9f8] p-3.5">
                  <div className="text-xs text-[#6a7673]">
                    {isZh ? "邮箱注册" : "Email Only"}
                  </div>
                  <div className="mt-1 font-mono text-xl font-bold text-[#0e1413]">
                    {formatNumber(u?.emailOnlyCount ?? 0)}
                  </div>
                </div>
              </div>

              <div className="mt-4 rounded-xl border border-[#e3e6e2] bg-[#f8f9f8] p-4 flex items-center justify-between">
                <div>
                  <div className="text-xs text-[#6a7673]">
                    {isZh
                      ? "全站用户剩余积分总余额"
                      : "Total Outstanding User Credits"}
                  </div>
                  <div className="mt-0.5 text-xs text-[#808c89]">
                    {isZh
                      ? `近 30 天新增注册：${u?.new30d ?? 0} 人`
                      : `New signups in last 30d: ${u?.new30d ?? 0}`}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 font-mono text-xl font-bold text-amber-700">
                  <Coins className="h-4 w-4" />
                  {formatNumber(u?.totalCreditsBalance ?? 0)}
                </div>
              </div>
            </div>

            {/* Provider Breakdown */}
            <div className="studio-surface rounded-2xl p-5 sm:p-6">
              <h2 className="text-base font-semibold text-[#0e1413]">
                {isZh ? "各 TTS 引擎调用分布" : "Usage by TTS Provider"}
              </h2>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#e3e6e2] text-[#6a7673]">
                      <th className="pb-2 font-medium">
                        {isZh ? "引擎" : "Provider"}
                      </th>
                      <th className="pb-2 text-right font-medium">
                        {isZh ? "调用" : "Jobs"}
                      </th>
                      <th className="pb-2 text-right font-medium">
                        {isZh ? "字符数" : "Chars"}
                      </th>
                      <th className="pb-2 text-right font-medium">
                        {isZh ? "扣积分" : "Credits"}
                      </th>
                      <th className="pb-2 text-right font-medium">
                        {isZh ? "失败" : "Failed"}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#eef1ee]">
                    {(overview?.byProvider ?? []).length === 0 ? (
                      <tr>
                        <td
                          colSpan={5}
                          className="py-6 text-center text-[#808c89]"
                        >
                          {isZh ? "暂无调用记录" : "No synthesis jobs yet"}
                        </td>
                      </tr>
                    ) : (
                      overview!.byProvider.map((row) => (
                        <tr key={row.provider} className="text-[#1b2422]">
                          <td className="py-2.5 font-medium">
                            {PROVIDER_LABELS[row.provider] ?? row.provider}
                          </td>
                          <td className="py-2.5 text-right font-mono tabular-nums">
                            {formatNumber(row.jobCount)}
                          </td>
                          <td className="py-2.5 text-right font-mono tabular-nums">
                            {formatNumber(row.totalChars)}
                          </td>
                          <td className="py-2.5 text-right font-mono tabular-nums text-amber-700">
                            {formatNumber(row.totalCredits)}
                          </td>
                          <td
                            className={`py-2.5 text-right font-mono tabular-nums ${
                              row.failedCount > 0
                                ? "font-semibold text-red-600"
                                : "text-[#808c89]"
                            }`}
                          >
                            {row.failedCount}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Top Voices Leaderboard */}
          <div className="studio-surface rounded-2xl p-5 sm:p-6">
            <h2 className="text-base font-semibold text-[#0e1413]">
              {isZh ? "热门音色排行 Top 10" : "Top 10 Most Used Voices"}
            </h2>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#e3e6e2] text-[#6a7673]">
                    <th className="pb-2 font-medium">#</th>
                    <th className="pb-2 font-medium">
                      {isZh ? "音色名称 / ID" : "Voice"}
                    </th>
                    <th className="pb-2 font-medium">
                      {isZh ? "引擎" : "Provider"}
                    </th>
                    <th className="pb-2 text-right font-medium">
                      {isZh ? "合成次数" : "Jobs"}
                    </th>
                    <th className="pb-2 text-right font-medium">
                      {isZh ? "累计字符" : "Total Chars"}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#eef1ee]">
                  {(overview?.topVoices ?? []).length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="py-6 text-center text-[#808c89]"
                      >
                        {isZh ? "暂无数据" : "No data yet"}
                      </td>
                    </tr>
                  ) : (
                    overview!.topVoices.map((v, idx) => (
                      <tr key={`${v.provider}-${v.voice_id}`}>
                        <td className="py-2.5 font-mono text-[#6a7673]">
                          {idx + 1}
                        </td>
                        <td className="py-2.5">
                          <span className="font-medium text-[#0e1413]">
                            {resolveVoiceName(v.voice_id, v.voice_name)}
                          </span>
                          {resolveVoiceName(v.voice_id, v.voice_name) !==
                            v.voice_id && (
                            <span className="ml-2 font-mono text-[11px] text-[#7a8683]">
                              {v.voice_id}
                            </span>
                          )}
                        </td>
                        <td className="py-2.5">
                          <Badge variant="secondary">
                            {PROVIDER_LABELS[v.provider] ?? v.provider}
                          </Badge>
                        </td>
                        <td className="py-2.5 text-right font-mono tabular-nums font-medium">
                          {formatNumber(v.jobCount)}
                        </td>
                        <td className="py-2.5 text-right font-mono tabular-nums text-[#5d6865]">
                          {formatNumber(v.totalChars)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </TabsContent>

        {/* ================================================================= */}
        {/* TAB 2: REGISTERED USERS                                           */}
        {/* ================================================================= */}
        <TabsContent value="users" className="mt-5 space-y-4">
          <div className="studio-surface rounded-2xl p-4 sm:p-5">
            {/* Search & Filters */}
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div className="relative flex-1 max-w-md">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7a8683]" />
                <input
                  type="text"
                  value={usersSearch}
                  onChange={(e) => {
                    setUsersSearch(e.target.value);
                    setUsersPage(1);
                  }}
                  placeholder={
                    isZh
                      ? "搜索邮箱、昵称或用户 ID..."
                      : "Search email, name, or user ID..."
                  }
                  className="h-9 w-full rounded-lg border border-[#dfe3de] bg-[#f8f9f8] pl-9 pr-3 text-sm text-[#0e1413] outline-none focus:border-teal-600 focus:bg-white"
                />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={usersTier}
                  onChange={(e) => {
                    setUsersTier(e.target.value as "all" | "pro" | "free");
                    setUsersPage(1);
                  }}
                  className="h-9 rounded-lg border border-[#dfe3de] bg-white px-2.5 text-xs font-medium text-[#1b2422]"
                >
                  <option value="all">{isZh ? "全部等级" : "All Tiers"}</option>
                  <option value="pro">Pro</option>
                  <option value="free">Free</option>
                </select>
                <select
                  value={usersAuth}
                  onChange={(e) => {
                    setUsersAuth(
                      e.target.value as "all" | "google" | "github" | "email"
                    );
                    setUsersPage(1);
                  }}
                  className="h-9 rounded-lg border border-[#dfe3de] bg-white px-2.5 text-xs font-medium text-[#1b2422]"
                >
                  <option value="all">
                    {isZh ? "全部登录方式" : "All Auth Methods"}
                  </option>
                  <option value="google">Google</option>
                  <option value="github">GitHub</option>
                  <option value="email">{isZh ? "邮箱密码" : "Email"}</option>
                </select>
              </div>
            </div>

            {/* Users Table */}
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#e3e6e2] text-[#6a7673]">
                    <th className="pb-2.5 font-medium">
                      {isZh ? "用户" : "User"}
                    </th>
                    <th className="pb-2.5 font-medium">
                      {isZh ? "登录方式" : "Auth"}
                    </th>
                    <th className="pb-2.5 font-medium">
                      {isZh ? "等级 / Stripe" : "Tier / Stripe"}
                    </th>
                    <th className="pb-2.5 text-right font-medium">
                      {isZh ? "积分余额" : "Credits"}
                    </th>
                    <th className="pb-2.5 text-right font-medium">
                      {isZh ? "合成 / 字符" : "Jobs / Chars"}
                    </th>
                    <th className="pb-2.5 text-right font-medium">
                      {isZh ? "累计购买" : "Purchased"}
                    </th>
                    <th className="pb-2.5 font-medium">
                      {isZh ? "注册时间" : "Joined"}
                    </th>
                    <th className="pb-2.5 text-right font-medium">
                      {isZh ? "操作" : "Actions"}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#eef1ee]">
                  {usersLoading && !usersData ? (
                    <tr>
                      <td
                        colSpan={8}
                        className="py-10 text-center text-[#6a7673]"
                      >
                        <Loader2 className="mx-auto h-5 w-5 animate-spin" />
                      </td>
                    </tr>
                  ) : (usersData?.items ?? []).length === 0 ? (
                    <tr>
                      <td
                        colSpan={8}
                        className="py-10 text-center text-[#808c89]"
                      >
                        {isZh ? "未找到匹配的注册用户" : "No matching users found"}
                      </td>
                    </tr>
                  ) : (
                    usersData!.items.map((item) => (
                      <tr
                        key={item.id}
                        className="hover:bg-[#f8f9f8] transition-colors"
                      >
                        <td className="py-3 pr-3">
                          <div className="font-medium text-[#0e1413]">
                            {item.full_name || "—"}
                          </div>
                          <div className="font-mono text-[11px] text-[#5d6865]">
                            {item.email || item.id.slice(0, 12)}
                          </div>
                        </td>
                        <td className="py-3 pr-3">
                          <div className="flex flex-wrap gap-1">
                            {item.has_google && (
                              <Badge variant="secondary">Google</Badge>
                            )}
                            {item.has_github && (
                              <Badge variant="secondary">GitHub</Badge>
                            )}
                            {item.has_password && (
                              <Badge variant="secondary">Email</Badge>
                            )}
                          </div>
                        </td>
                        <td className="py-3 pr-3">
                          <div className="flex flex-col items-start gap-1">
                            {item.tier === "pro" ? (
                              <Badge variant="pro">
                                <Sparkles className="h-3 w-3" />
                                Pro
                              </Badge>
                            ) : (
                              <Badge variant="free">Free</Badge>
                            )}
                            {item.stripe_customer_id && (
                              <span className="font-mono text-[10px] text-[#7a8683]">
                                {item.stripe_customer_id.slice(0, 14)}…
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 pr-3 text-right font-mono font-semibold tabular-nums text-[#0e1413]">
                          {formatNumber(item.credits_balance)}
                        </td>
                        <td className="py-3 pr-3 text-right font-mono tabular-nums text-[#424d4a]">
                          <div>{formatNumber(item.job_count)}</div>
                          <div className="text-[10px] text-[#7a8683]">
                            {formatNumber(item.total_chars)} ch
                          </div>
                        </td>
                        <td className="py-3 pr-3 text-right font-mono tabular-nums">
                          {item.purchase_count > 0 ? (
                            <span className="text-amber-700 font-medium">
                              +{formatNumber(item.total_purchased_credits)} (
                              {item.purchase_count})
                            </span>
                          ) : (
                            <span className="text-[#9aa5a2]">—</span>
                          )}
                        </td>
                        <td className="py-3 pr-3 whitespace-nowrap text-[#5d6865]">
                          {formatDateTime(item.created_at, locale)}
                        </td>
                        <td className="py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-7 px-2 text-[11px]"
                              disabled={actionBusyId === item.id}
                              onClick={() => {
                                setAdjustTarget(item);
                                setAdjustDelta("100");
                                setAdjustReason("");
                              }}
                            >
                              {isZh ? "调积分" : "Credits"}
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-7 px-2 text-[11px]"
                              disabled={actionBusyId === item.id}
                              onClick={() => void handleToggleUserTier(item)}
                            >
                              {item.tier === "pro"
                                ? isZh
                                  ? "降 Free"
                                  : "Set Free"
                                : isZh
                                  ? "升 Pro"
                                  : "Set Pro"}
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {usersData && (
              <PaginationBar
                page={usersData.page}
                totalPages={usersData.totalPages}
                total={usersData.total}
                isZh={isZh}
                onPageChange={setUsersPage}
              />
            )}
          </div>
        </TabsContent>

        {/* ================================================================= */}
        {/* TAB 3: PAYMENTS & CREDIT LEDGER                                   */}
        {/* ================================================================= */}
        <TabsContent value="payments" className="mt-5 space-y-4">
          {/* Payment Highlights Strip */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="studio-surface rounded-xl p-4">
              <div className="text-xs text-[#6a7673]">
                {isZh ? "累计营收（估算/实付）" : "Total Revenue"}
              </div>
              <div className="mt-1 font-mono text-xl font-bold text-[#0e1413]">
                {formatUsd(p?.revenueCents ?? 0)}
              </div>
            </div>
            <div className="studio-surface rounded-xl p-4">
              <div className="text-xs text-[#6a7673]">
                {isZh ? "近 30 天营收" : "30-Day Revenue"}
              </div>
              <div className="mt-1 font-mono text-xl font-bold text-amber-700">
                {formatUsd(p?.revenue30dCents ?? 0)}
              </div>
            </div>
            <div className="studio-surface rounded-xl p-4">
              <div className="text-xs text-[#6a7673]">
                {isZh ? "成功订单（近30天）" : "Orders (30d)"}
              </div>
              <div className="mt-1 font-mono text-xl font-bold text-[#0e1413]">
                {formatNumber(p?.totalOrders ?? 0)}{" "}
                <span className="text-xs font-normal text-[#6a7673]">
                  ({formatNumber(p?.orders30d ?? 0)})
                </span>
              </div>
            </div>
            <div className="studio-surface rounded-xl p-4">
              <div className="text-xs text-[#6a7673]">
                {isZh ? "退款 / 补偿笔数" : "Refunds / Adjustments"}
              </div>
              <div className="mt-1 font-mono text-xl font-bold text-[#0e1413]">
                {formatNumber(p?.refundCount ?? 0)}{" "}
                <span className="text-xs font-normal text-[#6a7673]">
                  (+{formatNumber(p?.refundCredits ?? 0)})
                </span>
              </div>
            </div>
          </div>

          <div className="studio-surface rounded-2xl p-4 sm:p-5">
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div className="relative flex-1 max-w-md">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7a8683]" />
                <input
                  type="text"
                  value={paymentsSearch}
                  onChange={(e) => {
                    setPaymentsSearch(e.target.value);
                    setPaymentsPage(1);
                  }}
                  placeholder={
                    isZh
                      ? "搜索用户邮箱或 Stripe Reference ID..."
                      : "Search user email or Stripe reference ID..."
                  }
                  className="h-9 w-full rounded-lg border border-[#dfe3de] bg-[#f8f9f8] pl-9 pr-3 text-sm text-[#0e1413] outline-none focus:border-teal-600 focus:bg-white"
                />
              </div>

              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { key: "purchase", label: isZh ? "仅支付订单" : "Purchases" },
                    { key: "all", label: isZh ? "全部流水" : "All Ledger" },
                    {
                      key: "signup_bonus",
                      label: isZh ? "注册赠分" : "Signup Bonus",
                    },
                    { key: "usage", label: isZh ? "消费扣分" : "Usage" },
                    { key: "refund", label: isZh ? "退款/调额" : "Refunds" },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => {
                      setPaymentsType(t.key);
                      setPaymentsPage(1);
                    }}
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                      paymentsType === t.key
                        ? "bg-[#0e1b1a] text-white"
                        : "bg-[#eef1ee] text-[#515d5a] hover:bg-[#e3e7e3]"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#e3e6e2] text-[#6a7673]">
                    <th className="pb-2.5 font-medium">
                      {isZh ? "时间" : "Time"}
                    </th>
                    <th className="pb-2.5 font-medium">
                      {isZh ? "用户" : "User"}
                    </th>
                    <th className="pb-2.5 font-medium">
                      {isZh ? "类型" : "Type"}
                    </th>
                    <th className="pb-2.5 font-medium">
                      {isZh ? "套餐 / 备注" : "Plan / Note"}
                    </th>
                    <th className="pb-2.5 text-right font-medium">
                      {isZh ? "金额 (USD)" : "Amount"}
                    </th>
                    <th className="pb-2.5 text-right font-medium">
                      {isZh ? "积分变动" : "Credits"}
                    </th>
                    <th className="pb-2.5 font-medium">Reference ID</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#eef1ee]">
                  {paymentsLoading && !paymentsData ? (
                    <tr>
                      <td
                        colSpan={7}
                        className="py-10 text-center text-[#6a7673]"
                      >
                        <Loader2 className="mx-auto h-5 w-5 animate-spin" />
                      </td>
                    </tr>
                  ) : (paymentsData?.items ?? []).length === 0 ? (
                    <tr>
                      <td
                        colSpan={7}
                        className="py-10 text-center text-[#808c89]"
                      >
                        {isZh ? "暂无交易记录" : "No transactions found"}
                      </td>
                    </tr>
                  ) : (
                    paymentsData!.items.map((tx) => {
                      const isAdminAdj = Boolean(tx.metadata?.admin_adjustment);
                      const note =
                        tx.plan_label ||
                        (typeof tx.metadata?.reason === "string"
                          ? tx.metadata.reason
                          : null) ||
                        "—";
                      return (
                        <tr
                          key={tx.id}
                          className="hover:bg-[#f8f9f8] transition-colors"
                        >
                          <td className="py-3 pr-3 whitespace-nowrap text-[#5d6865]">
                            {formatDateTime(tx.created_at, locale)}
                          </td>
                          <td className="py-3 pr-3">
                            <div className="font-medium text-[#0e1413]">
                              {tx.user_email || tx.user_id.slice(0, 10)}
                            </div>
                            {tx.user_name && (
                              <div className="text-[11px] text-[#7a8683]">
                                {tx.user_name}
                              </div>
                            )}
                          </td>
                          <td className="py-3 pr-3">
                            {tx.type === "purchase" ? (
                              <Badge variant="pro">
                                {isZh ? "支付购买" : "Purchase"}
                              </Badge>
                            ) : isAdminAdj ? (
                              <Badge variant="default">
                                {isZh ? "后台调额" : "Admin Adj"}
                              </Badge>
                            ) : tx.type === "signup_bonus" ? (
                              <Badge variant="free">
                                {isZh ? "注册赠分" : "Signup"}
                              </Badge>
                            ) : tx.type === "refund" ? (
                              <Badge variant="success">
                                {isZh ? "失败退回" : "Refund"}
                              </Badge>
                            ) : (
                              <Badge variant="secondary">
                                {isZh ? "合成消耗" : "Usage"}
                              </Badge>
                            )}
                          </td>
                          <td className="py-3 pr-3 max-w-[220px] truncate text-[#424d4a]">
                            {note}
                          </td>
                          <td className="py-3 pr-3 text-right font-mono tabular-nums font-medium text-[#0e1413]">
                            {tx.type === "purchase" ? (
                              <span>
                                {formatUsd(tx.amount_cents)}
                                {tx.is_estimated_amount && (
                                  <span
                                    className="ml-1 text-[10px] text-[#808c89]"
                                    title={
                                      isZh
                                        ? "按套餐定价估算"
                                        : "Estimated from plan pricing"
                                    }
                                  >
                                    ~
                                  </span>
                                )}
                              </span>
                            ) : (
                              <span className="text-[#9aa5a2]">—</span>
                            )}
                          </td>
                          <td
                            className={`py-3 pr-3 text-right font-mono font-semibold tabular-nums ${
                              tx.amount >= 0
                                ? "text-emerald-700"
                                : "text-[#424d4a]"
                            }`}
                          >
                            {tx.amount > 0 ? `+${tx.amount}` : tx.amount}
                          </td>
                          <td className="py-3 font-mono text-[11px] text-[#6a7673] max-w-[180px] truncate">
                            {tx.reference_id || "—"}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {paymentsData && (
              <PaginationBar
                page={paymentsData.page}
                totalPages={paymentsData.totalPages}
                total={paymentsData.total}
                isZh={isZh}
                onPageChange={setPaymentsPage}
              />
            )}
          </div>
        </TabsContent>

        {/* ================================================================= */}
        {/* TAB 4: USAGE & PROVIDER ACCOUNT POOL                              */}
        {/* ================================================================= */}
        <TabsContent value="usage" className="mt-5 space-y-6">
          {/* Monthly Provider Account Quota Pool */}
          <div className="studio-surface rounded-2xl p-5 sm:p-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-[#0e1413]">
                  {isZh
                    ? `当月引擎账号池配额消耗（${overview?.monthKey ?? "—"}）`
                    : `Monthly Provider Account Pool Usage (${overview?.monthKey ?? "—"})`}
                </h2>
                <p className="text-xs text-[#6a7673]">
                  {isZh
                    ? "来自 D1 provider_account_usage 表，实时监控多账号负载均衡与冷却状态"
                    : "Live per-account monthly character usage and failover cooldowns from provider_account_usage"}
                </p>
              </div>
            </div>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#e3e6e2] text-[#6a7673]">
                    <th className="pb-2 font-medium">
                      {isZh ? "引擎" : "Provider"}
                    </th>
                    <th className="pb-2 font-medium">
                      {isZh ? "配额桶 / SKU" : "Bucket"}
                    </th>
                    <th className="pb-2 font-medium">
                      {isZh ? "账号 ID" : "Account"}
                    </th>
                    <th className="pb-2 text-right font-medium">
                      {isZh ? "当月字符数" : "Chars Used"}
                    </th>
                    <th className="pb-2 text-right font-medium">
                      {isZh ? "请求数" : "Requests"}
                    </th>
                    <th className="pb-2 font-medium">
                      {isZh ? "状态" : "Status"}
                    </th>
                    <th className="pb-2 font-medium">
                      {isZh ? "更新时间" : "Updated"}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#eef1ee]">
                  {(overview?.providerAccountUsage ?? []).length === 0 ? (
                    <tr>
                      <td
                        colSpan={7}
                        className="py-6 text-center text-[#808c89]"
                      >
                        {isZh
                          ? "本月暂无引擎账号池消耗记录"
                          : "No provider account usage recorded this month"}
                      </td>
                    </tr>
                  ) : (
                    overview!.providerAccountUsage.map((row) => {
                      const inCooldown = row.cooldown_until > Date.now();
                      return (
                        <tr
                          key={`${row.provider}-${row.bucket}-${row.account_id}`}
                        >
                          <td className="py-2.5 font-medium">
                            {PROVIDER_LABELS[row.provider] ?? row.provider}
                          </td>
                          <td className="py-2.5 font-mono text-[#5d6865]">
                            {row.bucket}
                          </td>
                          <td className="py-2.5 font-mono text-[#0e1413]">
                            {row.account_id}
                          </td>
                          <td className="py-2.5 text-right font-mono tabular-nums font-semibold">
                            {formatNumber(row.chars_used)}
                          </td>
                          <td className="py-2.5 text-right font-mono tabular-nums">
                            {formatNumber(row.requests_count)}
                          </td>
                          <td className="py-2.5">
                            {inCooldown ? (
                              <Badge
                                variant="destructive"
                                title={row.last_error ?? undefined}
                              >
                                {isZh ? "冷却中" : "Cooldown"}
                              </Badge>
                            ) : (
                              <Badge variant="success">
                                {isZh ? "正常" : "Healthy"}
                              </Badge>
                            )}
                          </td>
                          <td className="py-2.5 text-[#6a7673]">
                            {formatDateTime(row.updated_at, locale)}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Recent TTS Jobs Table */}
          <div className="studio-surface rounded-2xl p-4 sm:p-5">
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div className="relative flex-1 max-w-md">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7a8683]" />
                <input
                  type="text"
                  value={usageSearch}
                  onChange={(e) => {
                    setUsageSearch(e.target.value);
                    setUsagePage(1);
                  }}
                  placeholder={
                    isZh
                      ? "搜索邮箱、音色或文本内容..."
                      : "Search email, voice, or text preview..."
                  }
                  className="h-9 w-full rounded-lg border border-[#dfe3de] bg-[#f8f9f8] pl-9 pr-3 text-sm text-[#0e1413] outline-none focus:border-teal-600 focus:bg-white"
                />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={usageProvider}
                  onChange={(e) => {
                    setUsageProvider(e.target.value);
                    setUsagePage(1);
                  }}
                  className="h-9 rounded-lg border border-[#dfe3de] bg-white px-2.5 text-xs font-medium text-[#1b2422]"
                >
                  <option value="all">
                    {isZh ? "全部引擎" : "All Providers"}
                  </option>
                  <option value="google">Google Cloud</option>
                  <option value="opensource">Open-Source</option>
                  <option value="mimo">Xiaomi MiMo</option>
                  <option value="breeze">BreezeBlue</option>
                </select>
                <select
                  value={usageStatus}
                  onChange={(e) => {
                    setUsageStatus(e.target.value);
                    setUsagePage(1);
                  }}
                  className="h-9 rounded-lg border border-[#dfe3de] bg-white px-2.5 text-xs font-medium text-[#1b2422]"
                >
                  <option value="all">
                    {isZh ? "全部状态" : "All Statuses"}
                  </option>
                  <option value="completed">
                    {isZh ? "成功" : "Completed"}
                  </option>
                  <option value="failed">{isZh ? "失败" : "Failed"}</option>
                  <option value="pending">
                    {isZh ? "处理中" : "Pending"}
                  </option>
                </select>
              </div>
            </div>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#e3e6e2] text-[#6a7673]">
                    <th className="pb-2.5 font-medium">
                      {isZh ? "时间" : "Time"}
                    </th>
                    <th className="pb-2.5 font-medium">
                      {isZh ? "用户" : "User"}
                    </th>
                    <th className="pb-2.5 font-medium">
                      {isZh ? "引擎 / 音色" : "Provider / Voice"}
                    </th>
                    <th className="pb-2.5 font-medium">
                      {isZh ? "文本预览" : "Text Preview"}
                    </th>
                    <th className="pb-2.5 text-right font-medium">
                      {isZh ? "字符 / 积分" : "Chars / Credits"}
                    </th>
                    <th className="pb-2.5 font-medium">
                      {isZh ? "状态" : "Status"}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#eef1ee]">
                  {usageLoading && !usageData ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="py-10 text-center text-[#6a7673]"
                      >
                        <Loader2 className="mx-auto h-5 w-5 animate-spin" />
                      </td>
                    </tr>
                  ) : (usageData?.items ?? []).length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="py-10 text-center text-[#808c89]"
                      >
                        {isZh ? "暂无合成记录" : "No synthesis jobs found"}
                      </td>
                    </tr>
                  ) : (
                    usageData!.items.map((job) => (
                      <tr
                        key={job.id}
                        className="hover:bg-[#f8f9f8] transition-colors"
                      >
                        <td className="py-3 pr-3 whitespace-nowrap text-[#5d6865]">
                          {formatDateTime(job.created_at, locale)}
                        </td>
                        <td className="py-3 pr-3">
                          {job.user_email ? (
                            <span className="font-mono text-[11px] text-[#0e1413]">
                              {job.user_email}
                            </span>
                          ) : (
                            <Badge variant="secondary">
                              {isZh ? "匿名游客" : "Anonymous"}
                            </Badge>
                          )}
                        </td>
                        <td className="py-3 pr-3">
                          {(() => {
                            const displayName = resolveVoiceName(
                              job.voice_id,
                              job.voice_name
                            );
                            return (
                              <>
                                <div className="font-medium text-[#0e1413]">
                                  {displayName}
                                </div>
                                {displayName !== job.voice_id && (
                                  <div className="font-mono text-[10px] text-[#8a9693]">
                                    {job.voice_id}
                                  </div>
                                )}
                              </>
                            );
                          })()}
                          <div className="text-[10.5px] text-[#7a8683]">
                            {PROVIDER_LABELS[job.provider] ?? job.provider}
                            {job.cache_hit && (
                              <span className="ml-1.5 rounded bg-teal-50 px-1 py-0.5 text-[9.5px] font-medium text-teal-700">
                                CACHE
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 pr-3 max-w-[260px]">
                          <p
                            className="truncate text-[#424d4a]"
                            title={job.text_preview ?? undefined}
                          >
                            {job.text_preview || "—"}
                          </p>
                          {job.error_message && (
                            <p
                              className="mt-0.5 truncate text-[11px] text-red-600"
                              title={job.error_message}
                            >
                              {job.error_message}
                            </p>
                          )}
                        </td>
                        <td className="py-3 pr-3 text-right font-mono tabular-nums whitespace-nowrap">
                          <div className="text-[#0e1413]">
                            {formatNumber(job.char_count)} ch
                          </div>
                          <div className="text-[10.5px] text-amber-700">
                            {job.credits_charged > 0
                              ? `-${job.credits_charged} cr`
                              : isZh
                                ? "免费"
                                : "Free"}
                          </div>
                        </td>
                        <td className="py-3 whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            {job.status === "completed" ? (
                              <Badge variant="success">
                                <CheckCircle2 className="h-3 w-3" />
                                {isZh ? "成功" : "OK"}
                              </Badge>
                            ) : job.status === "failed" ? (
                              <Badge variant="destructive">
                                <XCircle className="h-3 w-3" />
                                {isZh ? "失败" : "Failed"}
                              </Badge>
                            ) : (
                              <Badge variant="secondary">
                                {isZh ? "处理中" : "Pending"}
                              </Badge>
                            )}
                            {job.audio_url && (
                              <a
                                href={job.audio_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-teal-700 hover:text-teal-900"
                                title={isZh ? "打开音频" : "Open audio"}
                              >
                                <ExternalLink className="h-3.5 w-3.5" />
                              </a>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {usageData && (
              <PaginationBar
                page={usageData.page}
                totalPages={usageData.totalPages}
                total={usageData.total}
                isZh={isZh}
                onPageChange={setUsagePage}
              />
            )}
          </div>
        </TabsContent>

        {/* ================================================================= */}
        {/* TAB 5: USABILITY FEEDBACK & FEATURE REQUESTS                      */}
        {/* ================================================================= */}
        <TabsContent value="feedback" className="mt-5 space-y-5">
          {/* Summary KPI Cards */}
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="studio-surface rounded-2xl p-4">
              <div className="flex items-center justify-between text-xs text-[#636f6c]">
                <span>{isZh ? "累计收集反馈" : "Total Feedback"}</span>
                <MessageSquareHeart className="h-4 w-4 text-teal-700" />
              </div>
              <p className="mt-2 font-mono text-2xl font-bold text-[#0e1413]">
                {formatNumber(feedbackData?.summary.totalCount ?? 0)}
              </p>
            </div>
            <div className="studio-surface rounded-2xl p-4">
              <div className="flex items-center justify-between text-xs text-[#636f6c]">
                <span>{isZh ? "平均体验评分" : "Average Rating"}</span>
                <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
              </div>
              <p className="mt-2 font-mono text-2xl font-bold text-[#0e1413]">
                {feedbackData && feedbackData.summary.totalCount > 0
                  ? `${feedbackData.summary.avgRating} / 5`
                  : "—"}
              </p>
            </div>
            <div className="studio-surface rounded-2xl p-4">
              <div className="flex items-center justify-between text-xs text-[#636f6c]">
                <span>{isZh ? "生成播放顺畅率" : "Smooth Playback Rate"}</span>
                <ThumbsUp className="h-4 w-4 text-emerald-700" />
              </div>
              <p className="mt-2 font-mono text-2xl font-bold text-[#0e1413]">
                {feedbackData && feedbackData.summary.totalCount > 0
                  ? `${feedbackData.summary.workedWellRate}%`
                  : "—"}
              </p>
            </div>
          </div>

          {/* Top Requested Features */}
          {feedbackData && feedbackData.summary.topNeeds.length > 0 && (
            <div className="studio-surface rounded-2xl p-5">
              <h3 className="text-sm font-semibold text-[#0e1413]">
                {isZh ? "高频用户需求统计" : "Top Requested Features & Needs"}
              </h3>
              <div className="mt-3 flex flex-wrap gap-2">
                {feedbackData.summary.topNeeds.map((item) => (
                  <span
                    key={item.id}
                    className="inline-flex items-center gap-1.5 rounded-full border border-teal-700/20 bg-teal-50/80 px-3 py-1 text-xs font-medium text-teal-900"
                  >
                    <span>{getFeedbackNeedLabel(item.id, isZh)}</span>
                    <span className="rounded-full bg-teal-700/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold">
                      {item.count}
                    </span>
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Feedback Table & Filters */}
          <div className="studio-surface rounded-2xl p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="relative flex-1 sm:max-w-sm">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#85918e]" />
                <input
                  type="text"
                  value={feedbackSearch}
                  onChange={(e) => {
                    setFeedbackSearch(e.target.value);
                    setFeedbackPage(1);
                  }}
                  placeholder={
                    isZh
                      ? "搜索评论内容、音色或邮箱..."
                      : "Search comments, voice, or email..."
                  }
                  className="w-full rounded-xl border border-[#dfe3de] bg-[#f7f9f7] py-2 pl-8.5 pr-3 text-xs text-[#0e1413] placeholder:text-[#8f9b98] focus:border-teal-700/75 focus:bg-white focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-2">
                <select
                  value={feedbackRating}
                  onChange={(e) => {
                    setFeedbackRating(e.target.value);
                    setFeedbackPage(1);
                  }}
                  className="rounded-xl border border-[#dfe3de] bg-white px-3 py-2 text-xs text-[#0e1413] focus:border-teal-700/75 focus:outline-none"
                >
                  <option value="all">{isZh ? "全部评分" : "All Ratings"}</option>
                  <option value="5">5 ★</option>
                  <option value="4">4 ★</option>
                  <option value="3">3 ★</option>
                  <option value="2">2 ★</option>
                  <option value="1">1 ★</option>
                </select>
              </div>
            </div>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#e5e9e4] text-[11px] font-semibold uppercase tracking-wider text-[#6f7b78]">
                    <th className="py-2.5 pr-3">{isZh ? "时间" : "Time"}</th>
                    <th className="py-2.5 pr-3">{isZh ? "评分 / 状态" : "Rating"}</th>
                    <th className="py-2.5 pr-3">{isZh ? "使用音色" : "Voice"}</th>
                    <th className="py-2.5 pr-3">{isZh ? "需求标签与留言" : "Needs & Comment"}</th>
                    <th className="py-2.5">{isZh ? "联系邮箱" : "Contact"}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#eef1ed]">
                  {feedbackLoading ? (
                    <tr>
                      <td colSpan={5} className="py-10 text-center text-[#6f7b78]">
                        <Loader2 className="mx-auto h-5 w-5 animate-spin text-teal-700" />
                      </td>
                    </tr>
                  ) : !feedbackData || feedbackData.items.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-10 text-center text-[#6f7b78]">
                        {isZh ? "暂无用户反馈记录" : "No feedback submissions yet"}
                      </td>
                    </tr>
                  ) : (
                    feedbackData.items.map((fb) => (
                      <tr key={fb.id} className="align-top hover:bg-[#fafbfa]">
                        <td className="whitespace-nowrap py-3 pr-3 font-mono text-[11px] text-[#636f6c]">
                          {formatDateTime(fb.created_at, locale)}
                        </td>
                        <td className="whitespace-nowrap py-3 pr-3">
                          <div className="flex items-center gap-1 font-mono font-semibold text-[#0e1413]">
                            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                            <span>{fb.rating}/5</span>
                          </div>
                          <span
                            className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[10px] font-medium ${
                              fb.worked_well
                                ? "bg-emerald-50 text-emerald-800"
                                : "bg-amber-50 text-amber-800"
                            }`}
                          >
                            {fb.worked_well
                              ? isZh
                                ? "顺畅"
                                : "Smooth"
                              : isZh
                                ? "遇异常"
                                : "Issue"}
                          </span>
                        </td>
                        <td className="py-3 pr-3">
                          <p className="font-medium text-[#0e1413]">
                            {resolveVoiceName(fb.voice_id, fb.voice_name)}
                          </p>
                          <p className="font-mono text-[10px] text-[#7a8683]">
                            {fb.provider || "—"}
                            {fb.is_browser_local ? " (Local)" : ""} · {fb.char_count}c
                          </p>
                        </td>
                        <td className="max-w-md py-3 pr-3">
                          {fb.needs.length > 0 && (
                            <div className="mb-1.5 flex flex-wrap gap-1">
                              {fb.needs.map((needId) => (
                                <span
                                  key={needId}
                                  className="rounded-full border border-[#dce2dd] bg-[#f4f7f5] px-2 py-0.5 text-[10px] text-[#3a4643]"
                                >
                                  {getFeedbackNeedLabel(needId, isZh)}
                                </span>
                              ))}
                            </div>
                          )}
                          <p className="whitespace-pre-wrap text-[#25302e]">
                            {fb.comment || (
                              <span className="text-[#95a09d]">
                                {isZh ? "（未填写文字说明）" : "(No written comment)"}
                              </span>
                            )}
                          </p>
                        </td>
                        <td className="whitespace-nowrap py-3 font-mono text-[11px] text-[#55615e]">
                          {fb.contact_email || fb.user_email || "—"}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {feedbackData && (
              <PaginationBar
                page={feedbackData.page}
                totalPages={feedbackData.totalPages}
                total={feedbackData.total}
                isZh={isZh}
                onPageChange={setFeedbackPage}
              />
            )}
          </div>
        </TabsContent>

        {/* ================================================================= */}
        {/* TAB 6: CLIENT ERROR LOGS                                          */}
        {/* ================================================================= */}
        <TabsContent value="errors" className="mt-5 space-y-5">
          {/* Summary KPI Cards */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="studio-surface rounded-2xl p-4">
              <div className="flex items-center justify-between text-xs text-[#636f6c]">
                <span>{isZh ? "近 24 小时报错" : "Last 24h Errors"}</span>
                <Activity className="h-4 w-4 text-amber-600" />
              </div>
              <p className="mt-2 font-mono text-2xl font-bold text-[#0e1413]">
                {formatNumber(errorsData?.summary.last24hCount ?? 0)}
              </p>
            </div>
            <div className="studio-surface rounded-2xl p-4">
              <div className="flex items-center justify-between text-xs text-[#636f6c]">
                <span>{isZh ? "待处理报错 (Open)" : "Open Issues"}</span>
                <Bug className="h-4 w-4 text-red-600" />
              </div>
              <p className="mt-2 font-mono text-2xl font-bold text-red-700">
                {formatNumber(errorsData?.summary.openCount ?? 0)}
              </p>
            </div>
            <div className="studio-surface rounded-2xl p-4">
              <div className="flex items-center justify-between text-xs text-[#636f6c]">
                <span>{isZh ? "未解决崩溃 (Fatal)" : "Open Fatal Crashes"}</span>
                <AlertTriangle className="h-4 w-4 text-red-700" />
              </div>
              <p className="mt-2 font-mono text-2xl font-bold text-[#0e1413]">
                {formatNumber(errorsData?.summary.fatalCount ?? 0)}
              </p>
            </div>
            <div className="studio-surface rounded-2xl p-4">
              <div className="flex items-center justify-between text-xs text-[#636f6c]">
                <span>{isZh ? "累计错误日志" : "Total Recorded"}</span>
                <Database className="h-4 w-4 text-teal-700" />
              </div>
              <p className="mt-2 font-mono text-2xl font-bold text-[#0e1413]">
                {formatNumber(errorsData?.summary.totalCount ?? 0)}
              </p>
            </div>
          </div>

          {/* Open Error Source Breakdown Pills */}
          {errorsData && errorsData.summary.topSources.length > 0 && (
            <div className="studio-surface rounded-2xl p-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-[#3f4a48]">
                  {isZh ? "待处理来源分布：" : "Open by source:"}
                </span>
                {errorsData.summary.topSources.map((src) => (
                  <button
                    key={src.source}
                    type="button"
                    onClick={() => {
                      setErrorsSource(
                        errorsSource === src.source ? "all" : src.source
                      );
                      setErrorsPage(1);
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[11px] transition-colors cursor-pointer ${
                      errorsSource === src.source
                        ? "border-[#0e1b1a] bg-[#0e1b1a] text-white"
                        : "border-[#dfe3de] bg-[#f7f9f7] text-[#3a4643] hover:border-[#bfc7c2]"
                    }`}
                  >
                    <span>{src.source}</span>
                    <span className="rounded-full bg-black/10 px-1.5 py-0.2 text-[10px]">
                      {src.count}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Filters & Error Log Table */}
          <div className="studio-surface rounded-2xl p-5">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="relative flex-1 lg:max-w-sm">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#85918e]" />
                <input
                  type="text"
                  value={errorsSearch}
                  onChange={(e) => {
                    setErrorsSearch(e.target.value);
                    setErrorsPage(1);
                  }}
                  placeholder={
                    isZh
                      ? "搜索报错信息、堆栈、页面路径、音色或邮箱..."
                      : "Search message, stack, path, voice, or email..."
                  }
                  className="w-full rounded-xl border border-[#dfe3de] bg-[#f7f9f7] py-2 pl-8.5 pr-3 text-xs text-[#0e1413] placeholder:text-[#8f9b98] focus:border-teal-700/75 focus:bg-white focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={errorsSource}
                  onChange={(e) => {
                    setErrorsSource(e.target.value);
                    setErrorsPage(1);
                  }}
                  className="rounded-xl border border-[#dfe3de] bg-white px-2.5 py-2 text-xs text-[#0e1413] focus:border-teal-700/75 focus:outline-none"
                >
                  <option value="all">{isZh ? "全部来源" : "All Sources"}</option>
                  <option value="tts.local">tts.local</option>
                  <option value="tts.cloud">tts.cloud</option>
                  <option value="tts.preview">tts.preview</option>
                  <option value="audio.playback">audio.playback</option>
                  <option value="window.error">window.error</option>
                  <option value="unhandledrejection">unhandledrejection</option>
                  <option value="react.error_boundary">react.error_boundary</option>
                  <option value="resource.error">resource.error</option>
                </select>

                <select
                  value={errorsSeverity}
                  onChange={(e) => {
                    setErrorsSeverity(e.target.value);
                    setErrorsPage(1);
                  }}
                  className="rounded-xl border border-[#dfe3de] bg-white px-2.5 py-2 text-xs text-[#0e1413] focus:border-teal-700/75 focus:outline-none"
                >
                  <option value="all">{isZh ? "全部级别" : "All Severity"}</option>
                  <option value="fatal">Fatal</option>
                  <option value="error">Error</option>
                  <option value="warning">Warning</option>
                </select>

                <select
                  value={errorsStatus}
                  onChange={(e) => {
                    setErrorsStatus(e.target.value);
                    setErrorsPage(1);
                  }}
                  className="rounded-xl border border-[#dfe3de] bg-white px-2.5 py-2 text-xs text-[#0e1413] focus:border-teal-700/75 focus:outline-none"
                >
                  <option value="open">{isZh ? "仅待处理 (Open)" : "Open"}</option>
                  <option value="all">{isZh ? "全部状态" : "All Status"}</option>
                  <option value="resolved">{isZh ? "已解决 (Resolved)" : "Resolved"}</option>
                  <option value="ignored">{isZh ? "已忽略 (Ignored)" : "Ignored"}</option>
                </select>
              </div>
            </div>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#e5e9e4] text-[11px] font-semibold uppercase tracking-wider text-[#6f7b78]">
                    <th className="py-2.5 pr-3">{isZh ? "时间" : "Time"}</th>
                    <th className="py-2.5 pr-3">{isZh ? "级别 / 状态" : "Level / Status"}</th>
                    <th className="py-2.5 pr-3">{isZh ? "来源 / 音色" : "Source / Context"}</th>
                    <th className="py-2.5 pr-3">{isZh ? "报错摘要与页面" : "Message & Page"}</th>
                    <th className="py-2.5">{isZh ? "操作" : "Actions"}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#eef1ed]">
                  {errorsLoading ? (
                    <tr>
                      <td colSpan={5} className="py-10 text-center text-[#6f7b78]">
                        <Loader2 className="mx-auto h-5 w-5 animate-spin text-teal-700" />
                      </td>
                    </tr>
                  ) : !errorsData || errorsData.items.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-10 text-center text-[#6f7b78]">
                        {isZh ? "当前筛选条件下暂无客户端报错日志 🎉" : "No client error logs match these filters"}
                      </td>
                    </tr>
                  ) : (
                    errorsData.items.map((item) => {
                      const isExpanded = expandedErrorId === item.id;
                      const isBusy =
                        errorBusyId === item.id ||
                        errorBusyId === item.fingerprint;
                      return (
                        <tr key={item.id} className="align-top hover:bg-[#fafbfa]">
                          <td className="whitespace-nowrap py-3 pr-3 font-mono text-[11px] text-[#636f6c]">
                            {formatDateTime(item.created_at, locale)}
                            <p className="mt-0.5 text-[10px] text-[#95a09d]">
                              #{item.fingerprint.slice(0, 8)}
                            </p>
                          </td>
                          <td className="whitespace-nowrap py-3 pr-3">
                            <span
                              className={`inline-block rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                                item.severity === "fatal"
                                  ? "bg-red-100 text-red-800"
                                  : item.severity === "warning"
                                    ? "bg-amber-100 text-amber-900"
                                    : "bg-rose-50 text-rose-800"
                              }`}
                            >
                              {item.severity}
                            </span>
                            <div className="mt-1">
                              <span
                                className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-medium ${
                                  item.status === "resolved"
                                    ? "bg-emerald-50 text-emerald-800"
                                    : item.status === "ignored"
                                      ? "bg-stone-100 text-stone-600"
                                      : "bg-amber-50 text-amber-800"
                                }`}
                              >
                                {item.status}
                              </span>
                            </div>
                          </td>
                          <td className="py-3 pr-3">
                            <p className="font-mono text-[11px] font-semibold text-[#0e1413]">
                              {item.source}
                            </p>
                            {(item.component || item.voice_id || item.provider) && (
                              <p className="mt-0.5 font-mono text-[10px] text-[#6d7976]">
                                {[item.component, item.provider, item.voice_id]
                                  .filter(Boolean)
                                  .join(" · ")}
                              </p>
                            )}
                            {item.user_email && (
                              <p className="mt-0.5 font-mono text-[10px] text-teal-800">
                                {item.user_email}
                              </p>
                            )}
                          </td>
                          <td className="max-w-lg py-3 pr-3">
                            <p className="break-words font-medium text-[#17211f]">
                              {item.message}
                            </p>
                            <p className="mt-0.5 font-mono text-[10px] text-[#7a8683]">
                              {item.page_path || "/"} · {item.locale || "—"} ·{" "}
                              {item.viewport || "—"}
                            </p>
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedErrorId(isExpanded ? null : item.id)
                              }
                              className="mt-1.5 text-[11px] font-medium text-teal-800 hover:underline cursor-pointer"
                            >
                              {isExpanded
                                ? isZh
                                  ? "收起堆栈与详情"
                                  : "Hide details"
                                : isZh
                                  ? "展开堆栈 / UA / 元数据"
                                  : "Inspect stack & metadata"}
                            </button>
                            {isExpanded && (
                              <div className="mt-2 space-y-2 rounded-xl border border-[#e3e7e2] bg-[#f7f9f7] p-3 font-mono text-[10.5px] text-[#283330]">
                                {item.page_url && (
                                  <p className="break-all">
                                    <span className="font-semibold">URL: </span>
                                    {item.page_url}
                                  </p>
                                )}
                                {item.user_agent && (
                                  <p className="break-all">
                                    <span className="font-semibold">UA: </span>
                                    {item.user_agent}
                                  </p>
                                )}
                                {Object.keys(item.metadata).length > 0 && (
                                  <pre className="overflow-x-auto whitespace-pre-wrap rounded-lg bg-white p-2 text-[10px] ring-1 ring-[#e5e9e4]">
                                    {JSON.stringify(item.metadata, null, 2)}
                                  </pre>
                                )}
                                {item.stack && (
                                  <pre className="max-h-52 overflow-auto whitespace-pre-wrap rounded-lg bg-[#0f1716] p-2.5 text-[10px] text-emerald-200">
                                    {item.stack}
                                  </pre>
                                )}
                              </div>
                            )}
                          </td>
                          <td className="whitespace-nowrap py-3">
                            <div className="flex flex-col gap-1.5">
                              {item.status !== "resolved" ? (
                                <>
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() =>
                                      void handleUpdateErrorStatus({
                                        id: item.id,
                                        status: "resolved",
                                      })
                                    }
                                    className="rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-medium text-emerald-800 hover:bg-emerald-100 disabled:opacity-50 cursor-pointer"
                                  >
                                    {isZh ? "标记已解决" : "Resolve"}
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() =>
                                      void handleUpdateErrorStatus({
                                        fingerprint: item.fingerprint,
                                        status: "resolved",
                                      })
                                    }
                                    className="rounded-lg border border-teal-200 bg-white px-2 py-1 text-[10.5px] font-medium text-teal-800 hover:bg-teal-50 disabled:opacity-50 cursor-pointer"
                                  >
                                    {isZh ? "批量解决同类" : "Resolve similar"}
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() =>
                                      void handleUpdateErrorStatus({
                                        id: item.id,
                                        status: "ignored",
                                      })
                                    }
                                    className="rounded-lg border border-[#dfe3de] bg-white px-2 py-1 text-[10.5px] text-[#636f6c] hover:bg-[#f4f6f4] disabled:opacity-50 cursor-pointer"
                                  >
                                    {isZh ? "忽略" : "Ignore"}
                                  </button>
                                </>
                              ) : (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() =>
                                    void handleUpdateErrorStatus({
                                      id: item.id,
                                      status: "open",
                                    })
                                  }
                                  className="rounded-lg border border-[#dfe3de] bg-white px-2 py-1 text-[11px] text-[#495552] hover:bg-[#f4f6f4] disabled:opacity-50 cursor-pointer"
                                >
                                  {isZh ? "重新打开" : "Reopen"}
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {errorsData && (
              <PaginationBar
                page={errorsData.page}
                totalPages={errorsData.totalPages}
                total={errorsData.total}
                isZh={isZh}
                onPageChange={setErrorsPage}
              />
            )}
          </div>
        </TabsContent>
      </Tabs>

      {/* Credit Adjustment Modal */}
      {adjustTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs"
          onClick={() => setAdjustTarget(null)}
        >
          <div
            className="studio-surface w-full max-w-md rounded-2xl p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-bold text-[#0e1413]">
              {isZh ? "手动调整用户积分" : "Adjust User Credits"}
            </h3>
            <p className="mt-1 text-xs text-[#5d6865]">
              {adjustTarget.email || adjustTarget.id} ·{" "}
              {isZh ? "当前余额" : "Current balance"}:{" "}
              <strong className="font-mono text-[#0e1413]">
                {formatNumber(adjustTarget.credits_balance)}
              </strong>
            </p>

            <div className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-medium text-[#424d4a]">
                  {isZh
                    ? "增减积分（正数赠送，负数扣除）"
                    : "Delta (positive to grant, negative to deduct)"}
                </label>
                <input
                  type="number"
                  value={adjustDelta}
                  onChange={(e) => setAdjustDelta(e.target.value)}
                  className="mt-1 h-9 w-full rounded-lg border border-[#dfe3de] bg-white px-3 font-mono text-sm text-[#0e1413] outline-none focus:border-teal-600"
                />
                <div className="mt-1.5 flex gap-1.5">
                  {[100, 500, 1500, -100].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setAdjustDelta(String(preset))}
                      className="rounded-md bg-[#eef1ee] px-2 py-0.5 font-mono text-[11px] text-[#424d4a] hover:bg-[#e1e6e1] cursor-pointer"
                    >
                      {preset > 0 ? `+${preset}` : preset}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#424d4a]">
                  {isZh ? "备注原因（写入积分账本）" : "Reason (logged in ledger)"}
                </label>
                <input
                  type="text"
                  value={adjustReason}
                  onChange={(e) => setAdjustReason(e.target.value)}
                  placeholder={
                    isZh
                      ? "例如：客服补偿 / 活动赠送 / 内部测试"
                      : "e.g. Support compensation / Promo gift"
                  }
                  className="mt-1 h-9 w-full rounded-lg border border-[#dfe3de] bg-white px-3 text-sm text-[#0e1413] outline-none focus:border-teal-600"
                />
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setAdjustTarget(null)}
              >
                {isZh ? "取消" : "Cancel"}
              </Button>
              <Button
                size="sm"
                disabled={actionBusyId === adjustTarget.id}
                onClick={() => void handleSubmitCreditAdjustment()}
              >
                {actionBusyId === adjustTarget.id && (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                )}
                {isZh ? "确认调整" : "Confirm"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function PaginationBar({
  page,
  totalPages,
  total,
  isZh,
  onPageChange,
}: {
  page: number;
  totalPages: number;
  total: number;
  isZh: boolean;
  onPageChange: (nextPage: number) => void;
}) {
  return (
    <div className="mt-4 flex items-center justify-between border-t border-[#eef1ee] pt-3 text-xs text-[#5d6865]">
      <span>
        {isZh
          ? `共 ${formatNumber(total)} 条 · 第 ${page} / ${totalPages} 页`
          : `${formatNumber(total)} total · Page ${page} of ${totalPages}`}
      </span>
      <div className="flex items-center gap-1.5">
        <Button
          variant="outline"
          size="sm"
          className="h-7 px-2"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          {isZh ? "上一页" : "Prev"}
        </Button>
        <Button
          variant="outline"
          size="sm"
          className="h-7 px-2"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
        >
          {isZh ? "下一页" : "Next"}
          <ChevronRight className="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  );
}
