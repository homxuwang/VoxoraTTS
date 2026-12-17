"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Clock,
  Coins,
  CreditCard,
  FileAudio,
  Gift,
  Loader2,
  RefreshCw,
  Sparkles,
  Zap,
} from "lucide-react";
import type { CreditTransaction, TTSJob } from "@/types/database";
import { AudioPlayer } from "./AudioPlayer";
import { useAuth } from "./AuthProvider";
import { useLanguage } from "./LanguageProvider";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./ui/tabs";

function formatDate(iso: string, locale: "zh" | "en"): string {
  try {
    return new Intl.DateTimeFormat(locale === "zh" ? "zh-CN" : "en-US", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function HistoryClient({
  initialJobs,
  initialTransactions,
}: {
  initialJobs: TTSJob[];
  initialTransactions: CreditTransaction[];
}) {
  const { user, profile, loading, openAuthModal } = useAuth();
  const { locale, t } = useLanguage();
  const [jobs, setJobs] = useState<TTSJob[]>(initialJobs);
  const [transactions, setTransactions] =
    useState<CreditTransaction[]>(initialTransactions);
  const [refreshing, setRefreshing] = useState(false);
  const [openingPortal, setOpeningPortal] = useState(false);
  const [portalError, setPortalError] = useState<string | null>(null);

  const handleOpenBillingPortal = async () => {
    setPortalError(null);
    setOpeningPortal(true);
    try {
      const response = await fetch("/api/stripe/portal", {
        method: "POST",
      });
      const data = await response.json();
      if (!response.ok) {
        setPortalError(
          data.error ||
            (locale === "zh"
              ? "暂时无法打开订阅与账单管理页面。"
              : "Unable to open billing portal.")
        );
        return;
      }
      if (data.url) {
        window.location.href = data.url;
      }
    } catch {
      setPortalError(
        locale === "zh"
          ? "网络错误，无法打开账单管理页面。"
          : "Network error while opening billing portal."
      );
    } finally {
      setOpeningPortal(false);
    }
  };

  const handleRefresh = useCallback(async () => {
    if (!user) return;
    setRefreshing(true);
    try {
      const res = await fetch("/api/history");
      if (res.ok) {
        const data = (await res.json().catch(() => null)) as {
          jobs?: TTSJob[];
          transactions?: CreditTransaction[];
        } | null;
        if (data) {
          setJobs(data.jobs ?? []);
          setTransactions(data.transactions ?? []);
        }
      }
    } catch {
      // Network error while refreshing history; keep existing list without crashing
    } finally {
      setRefreshing(false);
    }
  }, [user]);

  useEffect(() => {
    if (user && initialJobs.length === 0) {
      void handleRefresh();
    }
  }, [user, initialJobs.length, handleRefresh]);

  if (loading) {
    return (
      <div className="mx-auto flex max-w-4xl items-center justify-center px-4 py-20 text-stone-500">
        <Loader2 className="h-5 w-5 animate-spin mr-2" />
        {t.history.loading}
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <div className="studio-surface rounded-2xl p-9">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#0e1b1a] text-teal-300 shadow-xs">
            <FileAudio className="h-5 w-5" />
          </span>
          <h1 className="mt-4 text-xl font-bold tracking-[-0.025em] text-[#0e1413]">
            {t.history.signInTitle}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#55615e]">{t.history.signInDesc}</p>
          <Button
            className="mt-6"
            size="lg"
            onClick={() => openAuthModal("register", "/history")}
          >
            <Gift className="h-4 w-4" />
            {t.history.signInBtn}
          </Button>
        </div>
      </div>
    );
  }

  const isPaidUser = Boolean(
    profile && (profile.tier === "pro" || Boolean(profile.stripe_customer_id))
  );

  const resolveJobExpiration = (job: TTSJob): {
    expiresAtMs: number;
    isExpired: boolean;
    retentionDays: number;
  } => {
    const inferredDays = job.audio_url?.includes("/tts/pro/") ? 30 : 1;
    if (job.expires_at) {
      const parsed = Date.parse(job.expires_at);
      if (!Number.isNaN(parsed)) {
        return {
          expiresAtMs: parsed,
          isExpired: Date.now() > parsed,
          retentionDays: inferredDays,
        };
      }
    }
    const createdMs = Date.parse(job.created_at);
    const baseMs = Number.isNaN(createdMs) ? Date.now() : createdMs;
    const expiresAtMs = baseMs + inferredDays * 24 * 60 * 60 * 1000;
    return {
      expiresAtMs,
      isExpired: Date.now() > expiresAtMs,
      retentionDays: inferredDays,
    };
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-[-0.03em] text-[#0e1413]">
            {t.history.title}
          </h1>
          <p className="mt-1 text-sm text-[#55615e]">{t.history.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 rounded-xl border border-[#dfe3de] bg-white px-3 py-1.5 text-xs shadow-2xs">
            <Clock className="h-3.5 w-3.5 text-teal-700" />
            <span className="text-[#525e5b]">
              {isPaidUser
                ? locale === "zh"
                  ? "云端音频保留：30 天（1 个月）"
                  : "Cloud Retention: 30 days (1 month)"
                : locale === "zh"
                  ? "云端音频保留：1 天"
                  : "Cloud Retention: 1 day"}
            </span>
            {!isPaidUser && (
              <Link
                href="/pricing"
                className="ml-1 font-semibold text-amber-800 underline underline-offset-2 hover:text-amber-950"
              >
                {locale === "zh" ? "升级享 30 天" : "Upgrade to 30d"}
              </Link>
            )}
          </div>

          <div className="flex items-center gap-1.5 rounded-xl border border-[#dfe3de] bg-white px-3 py-1.5 text-xs shadow-2xs">
            <Coins className="h-3.5 w-3.5 text-amber-600" />
            <span className="font-mono font-semibold tabular-nums text-[#0e1413]">
              {profile?.credits_balance ?? 0}
            </span>
            <span className="text-[#697572]">{t.history.creditsRemaining}</span>
          </div>

          {profile?.stripe_customer_id && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={openingPortal}
              onClick={() => void handleOpenBillingPortal()}
            >
              {openingPortal ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <CreditCard className="h-3.5 w-3.5 text-amber-700" />
              )}
              {profile.tier === "pro"
                ? locale === "zh"
                  ? "管理 / 退订包月"
                  : "Manage / Cancel Plan"
                : locale === "zh"
                  ? "账单与发票"
                  : "Billing & Invoices"}
            </Button>
          )}

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void handleRefresh()}
            disabled={refreshing}
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
            />
            {t.history.refresh}
          </Button>
        </div>
      </div>

      {portalError && (
        <div
          role="alert"
          className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-800"
        >
          {portalError}
        </div>
      )}

      <Tabs defaultValue="generations">
        <TabsList>
          <TabsTrigger value="generations">
            {t.history.tabGenerations} ({jobs.length})
          </TabsTrigger>
          <TabsTrigger value="ledger">
            {t.history.tabLedger} ({transactions.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="generations" className="mt-5">
          {jobs.length === 0 ? (
            <div className="studio-surface rounded-2xl p-10 text-center">
              <p className="text-sm font-semibold text-stone-900">
                {t.history.emptyTitle}
              </p>
              <p className="mt-1 text-xs text-stone-500">
                {t.history.emptyDesc}
              </p>
              <Button asChild className="mt-5" size="sm">
                <Link href="/">
                  {t.history.openStudio}
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              {jobs.map((job) => {
                const expiration = resolveJobExpiration(job);
                return (
                <article
                  key={job.id}
                  className="studio-surface rounded-2xl p-4 sm:p-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge
                        variant={
                          job.provider === "google" ||
                          job.provider === "opensource"
                            ? "free"
                            : "pro"
                        }
                      >
                        {job.provider === "breeze" ? (
                          <>
                            <Sparkles className="h-3 w-3" />
                            BreezeBlue v2
                          </>
                        ) : job.provider === "mimo" ? (
                          <>
                            <Sparkles className="h-3 w-3" />
                            MiMo-V2.5-TTS
                          </>
                        ) : job.provider === "opensource" ? (
                          locale === "zh" ? "开源 TTS" : "Open-Source TTS"
                        ) : (
                          "Google Cloud"
                        )}
                      </Badge>
                      <span className="text-sm font-semibold text-stone-900">
                        {job.voice_name || job.voice_id}
                      </span>
                      <span className="font-mono text-xs text-stone-500">
                        {job.char_count} {t.history.charsUnit}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500">
                      {job.cache_hit ? (
                        <Badge variant="success">
                          <Zap className="h-3 w-3" />
                          {t.history.cacheHitBadge}
                        </Badge>
                      ) : job.status === "failed" ? (
                        <Badge variant="destructive">
                          {t.history.failedRefunded}
                        </Badge>
                      ) : (
                        <Badge variant="secondary">
                          {job.credits_charged === 0
                            ? t.history.freeLabel
                            : `${job.credits_charged} ${t.history.creditsUnit}`}
                        </Badge>
                      )}
                      {job.status === "completed" && (
                        <span className="rounded bg-stone-100 px-1.5 py-0.5 font-mono text-[10px] text-stone-600">
                          {expiration.isExpired
                            ? locale === "zh"
                              ? "已过期清理"
                              : "Expired"
                            : locale === "zh"
                              ? `保留至 ${formatDate(new Date(expiration.expiresAtMs).toISOString(), locale)}`
                              : `Kept until ${formatDate(new Date(expiration.expiresAtMs).toISOString(), locale)}`}
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1 font-mono text-[11px]">
                        <Clock className="h-3 w-3" />
                        {formatDate(job.created_at, locale)}
                      </span>
                    </div>
                  </div>

                  {job.text_preview && (
                    <p className="mt-2.5 text-sm leading-relaxed text-stone-700">
                      “{job.text_preview}
                      {job.text_preview.length >= 240 ? "…" : ""}”
                    </p>
                  )}

                  {job.audio_url && job.status === "completed" && (
                    expiration.isExpired ? (
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-stone-200 bg-stone-50/70 px-3.5 py-2.5 text-xs text-stone-500">
                        <span>
                          {locale === "zh"
                            ? `该音频已超过 ${expiration.retentionDays} 天云端保存期并自动清理。`
                            : `Audio file exceeded its ${expiration.retentionDays}-day cloud retention window and was removed.`}
                        </span>
                        {!isPaidUser && (
                          <Link
                            href="/pricing"
                            className="font-semibold text-amber-800 underline underline-offset-2 hover:text-amber-950"
                          >
                            {locale === "zh"
                              ? "升级付费版保留 30 天 →"
                              : "Upgrade for 30-day retention →"}
                          </Link>
                        )}
                      </div>
                    ) : (
                      <div className="mt-3.5">
                        <AudioPlayer
                          src={job.audio_url}
                          compact
                          downloadFileName={`voxora-${job.voice_id}-${job.id.slice(
                            0,
                            8
                          )}.mp3`}
                        />
                      </div>
                    )
                  )}

                  {job.status === "failed" && job.error_message && (
                    <p className="mt-2 text-xs text-red-700">
                      {job.error_message}
                    </p>
                  )}
                </article>
                );
              })}
            </div>
          )}
        </TabsContent>

        <TabsContent value="ledger" className="mt-5">
          {transactions.length === 0 ? (
            <div className="studio-surface rounded-2xl p-8 text-center text-sm text-stone-500">
              {t.history.emptyLedger}
            </div>
          ) : (
            <div className="studio-surface overflow-hidden rounded-2xl">
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-stone-200 bg-stone-50 text-xs uppercase tracking-wider text-stone-500">
                      <th className="px-4 py-3">
                        {t.history.ledgerHeaders.type}
                      </th>
                      <th className="px-4 py-3">
                        {t.history.ledgerHeaders.amount}
                      </th>
                      <th className="px-4 py-3">
                        {t.history.ledgerHeaders.reference}
                      </th>
                      <th className="px-4 py-3 text-right">
                        {t.history.ledgerHeaders.date}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-200/70 bg-white">
                    {transactions.map((tx) => (
                      <tr key={tx.id}>
                        <td className="px-4 py-3">
                          <Badge
                            variant={
                              tx.type === "purchase" ||
                              tx.type === "signup_bonus" ||
                              tx.type === "refund"
                                ? "success"
                                : "secondary"
                            }
                          >
                            {t.history.txTypes[tx.type] ??
                              tx.type.replace("_", " ")}
                          </Badge>
                        </td>
                        <td
                          className={`px-4 py-3 font-mono font-semibold ${
                            tx.amount > 0
                              ? "text-emerald-700"
                              : "text-stone-800"
                          }`}
                        >
                          {tx.amount > 0 ? `+${tx.amount}` : tx.amount}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-stone-500">
                          {tx.reference_id
                            ? `${tx.reference_id.slice(0, 22)}${
                                tx.reference_id.length > 22 ? "…" : ""
                              }`
                            : "—"}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-xs text-stone-500">
                          {formatDate(tx.created_at, locale)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
