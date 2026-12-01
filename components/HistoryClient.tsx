"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Clock,
  Coins,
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

  const handleRefresh = useCallback(async () => {
    if (!user) return;
    setRefreshing(true);
    try {
      const res = await fetch("/api/history");
      if (res.ok) {
        const data = await res.json();
        setJobs(data.jobs ?? []);
        setTransactions(data.transactions ?? []);
      }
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
        <div className="studio-surface rounded-2xl p-8">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-teal-50 text-teal-800">
            <FileAudio className="h-6 w-6" />
          </span>
          <h1 className="mt-4 text-xl font-bold text-stone-950">
            {t.history.signInTitle}
          </h1>
          <p className="mt-2 text-sm text-stone-600">{t.history.signInDesc}</p>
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

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-950">
            {t.history.title}
          </h1>
          <p className="mt-1 text-sm text-stone-600">{t.history.subtitle}</p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-xs">
            <Coins className="h-3.5 w-3.5 text-amber-700" />
            <span className="font-mono font-semibold text-stone-900">
              {profile?.credits_balance ?? 0}
            </span>
            <span className="text-stone-500">{t.history.creditsRemaining}</span>
          </div>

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
              {jobs.map((job) => (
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
                  )}

                  {job.status === "failed" && job.error_message && (
                    <p className="mt-2 text-xs text-red-700">
                      {job.error_message}
                    </p>
                  )}
                </article>
              ))}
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
