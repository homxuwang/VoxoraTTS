"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  Clock,
  Loader2,
  Lock,
  MousePointerClick,
  RefreshCw,
  Shield,
  TrendingDown,
} from "lucide-react";
import type { FunnelDashboardData, FunnelPageSummary } from "@/lib/db/checkout-events";
import { useAuth } from "./AuthProvider";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { cn } from "@/lib/utils";

interface AdminFunnelClientProps {
  initialAuthorized: boolean;
  adminConfigured: boolean;
  currentUserEmail: string | null;
}

const TARGET_LABELS: Record<string, string> = {
  trial_pack: "首单试用包 ($1.9 · 限购1次)",
  credits_500: "Starter 充值包 ($4.9)",
  pro_monthly: "Pro Studio 包月 ($12/月)",
  credits_2000: "Creator 充值包 ($19)",
  dubbing_manual: "配音包 · 按套付 (¥19.9)",
  dubbing_credits: "配音包 · 积分抵扣 (2,500分)",
  dubbing_strip: "Pricing 页配音导流条",
  dubbing_to_pricing: "配音页跳转充值页",
  dubbing_topup_from_insufficient: "积分不足跳转充值",
  hero_apply: "首屏「提交文案」按钮",
  hero_samples: "首屏「听成品」按钮",
};

const SECTION_LABELS: Record<string, string> = {
  plan_trial_pack: "看到 $1.9 首单试用包",
  plan_credits_500: "看到 Starter 卡片",
  plan_pro_monthly: "看到 Pro 月付卡片",
  plan_credits_2000: "看到 Creator 卡片",
  dubbing_strip: "看到配音包导流条",
  billing_formula: "看到计费公式",
  samples: "看到成品试听区",
  before_after: "看到机翻对比区",
  pricing_card: "看到收费说明区",
  apply_form: "滚到下单表单区",
};

const ACTION_LABELS: Record<string, string> = {
  page_view: "仅浏览页面",
  section_view: "滚动浏览区块",
  plan_hover: "悬停套餐卡片犹豫",
  cta_click: "点击购买/下单按钮",
  auth_gate: "被「先登录」弹窗拦截",
  credits_insufficient: "积分不足提示",
  payment_toggle: "切换付款方式",
  form_start: "开始填表",
  form_field: "填表停留",
  checkout_redirect: "跳转 Stripe 收银台",
  checkout_canceled: "从 Stripe 取消返回",
  checkout_error: "下单报错",
};

function pct(num: number, den: number): string {
  if (!den) return "0%";
  return `${Math.round((num / den) * 100)}%`;
}

export function AdminFunnelClient({
  initialAuthorized,
  adminConfigured,
  currentUserEmail,
}: AdminFunnelClientProps) {
  const { user, openAuthModal } = useAuth();
  const [authorized, setAuthorized] = useState(initialAuthorized);
  const [days, setDays] = useState<number>(14);
  const [tab, setTab] = useState<"pricing" | "dubbing">("pricing");
  const [data, setData] = useState<FunnelDashboardData | null>(null);
  const [loading, setLoading] = useState(initialAuthorized);
  const [error, setError] = useState<string | null>(null);

  const fetchFunnel = useCallback(async (windowDays: number) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/funnel?days=${windowDays}`, { cache: "no-store" });
      if (res.status === 401 || res.status === 403) {
        setAuthorized(false);
        return;
      }
      const json = (await res.json().catch(() => ({}))) as FunnelDashboardData & {
        error?: string;
      };
      if (!res.ok) {
        setError(json.error || "加载失败");
        return;
      }
      setAuthorized(true);
      setData(json);
    } catch {
      setError("网络异常，无法加载漏斗数据。");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (authorized) {
      void fetchFunnel(days);
    }
  }, [authorized, days, fetchFunnel]);

  if (!user && !authorized) {
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center">
        <div className="studio-surface rounded-2xl p-8">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#0e1b1a] text-teal-300 shadow-xs">
            <Lock className="h-5 w-5" />
          </span>
          <h1 className="mt-4 text-xl font-bold text-[#0e1413]">需要管理员登录</h1>
          <p className="mt-2 text-sm text-[#5d6865]">
            请使用 ADMIN_EMAILS 中的管理员账号登录查看付款犹豫监控数据。
          </p>
          <Button className="mt-6" onClick={() => openAuthModal("login", "/admin/funnel")}>
            登录管理员账号
          </Button>
        </div>
      </div>
    );
  }

  if (!authorized) {
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center">
        <div className="studio-surface rounded-2xl p-8">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-amber-200 bg-amber-50 text-amber-700">
            <Shield className="h-5 w-5" />
          </span>
          <h1 className="mt-4 text-xl font-bold text-[#0e1413]">
            {!adminConfigured ? "尚未配置管理员白名单" : "无权访问"}
          </h1>
          <p className="mt-2 text-sm text-[#5d6865]">
            {!adminConfigured
              ? "请配置 ADMIN_EMAILS 环境变量。"
              : `当前账号（${user?.email || currentUserEmail || "未知"}）不在 ADMIN_EMAILS 白名单中。`}
          </p>
        </div>
      </div>
    );
  }

  const summary: FunnelPageSummary | null = data ? data[tab] : null;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#5d6865]">
            <Link href="/admin" className="inline-flex items-center gap-1 hover:text-[#0e1413]">
              <ArrowLeft className="h-3.5 w-3.5" />
              返回总后台
            </Link>
            <span className="text-[#cfd5cf]">/</span>
            <Link href="/admin/dubbing" className="text-teal-800 hover:underline">
              跨境配音试点台账
            </Link>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-[#0e1413]">
              付款犹豫与流失监控
            </h1>
            {data && (
              <Badge variant="free" className="font-mono text-xs">
                共采集 {data.totalEvents} 条行为事件
              </Badge>
            )}
          </div>
          <p className="mt-1 text-xs text-[#5d6865]">
            追踪用户在 /pricing 和 /dubbing 的停留时长、悬停犹豫、登录拦截、积分不足与表单放弃点。
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-xl bg-[#eef1ee] p-0.5 text-xs">
            {[7, 14, 30].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDays(d)}
                className={cn(
                  "rounded-lg px-3 py-1.5 font-medium cursor-pointer",
                  days === d ? "bg-white text-[#0e1413] shadow-2xs" : "text-[#5d6865]"
                )}
              >
                近 {d} 天
              </button>
            ))}
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void fetchFunnel(days)}
            disabled={loading}
          >
            <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} />
            刷新
          </Button>
        </div>
      </div>

      {/* Page switcher */}
      <div className="mt-5 flex gap-2">
        {(
          [
            ["pricing", "/pricing 套餐充值页"],
            ["dubbing", "/dubbing 跨境配音包页"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={cn(
              "rounded-xl border px-4 py-2 text-xs font-semibold transition-all cursor-pointer",
              tab === key
                ? "border-teal-700 bg-teal-50 text-teal-900"
                : "border-[#d8ddd8] bg-white text-[#55615e] hover:border-[#bfc7c1]"
            )}
          >
            {label}
            {data && (
              <span className="ml-2 font-mono text-[11px] opacity-75">
                ({data[key].sessions} 会话)
              </span>
            )}
          </button>
        ))}
      </div>

      {error && (
        <div className="mt-4 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading && !summary ? (
        <div className="py-20 text-center text-xs text-[#6a7673]">
          <Loader2 className="mx-auto h-5 w-5 animate-spin text-teal-700" />
          <p className="mt-2">正在汇总付款漏斗数据...</p>
        </div>
      ) : summary ? (
        <div className="mt-6 space-y-6">
          {/* KPI Row */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <div className="studio-surface rounded-2xl p-4">
              <div className="flex items-center justify-between text-xs text-[#5d6865]">
                <span>访问会话</span>
                <Activity className="h-4 w-4 text-teal-700" />
              </div>
              <p className="mt-2 font-mono text-2xl font-bold text-[#0e1413]">{summary.sessions}</p>
              <p className="mt-1 text-[11px] text-[#6a7673]">
                停留 ≥10秒：{summary.engagedSessions} ({pct(summary.engagedSessions, summary.sessions)})
              </p>
            </div>

            <div className="studio-surface rounded-2xl p-4">
              <div className="flex items-center justify-between text-xs text-[#5d6865]">
                <span>点击购买 / 下单</span>
                <MousePointerClick className="h-4 w-4 text-indigo-700" />
              </div>
              <p className="mt-2 font-mono text-2xl font-bold text-[#0e1413]">
                {summary.ctaSessions}
              </p>
              <p className="mt-1 text-[11px] text-[#6a7673]">
                点击率 {pct(summary.ctaSessions, summary.sessions)}
              </p>
            </div>

            <div className="studio-surface rounded-2xl p-4">
              <div className="flex items-center justify-between text-xs text-[#5d6865]">
                <span>登录拦截 / 余额不足</span>
                <TrendingDown className="h-4 w-4 text-amber-700" />
              </div>
              <p className="mt-2 font-mono text-2xl font-bold text-[#0e1413]">
                {summary.authGateSessions + summary.insufficientCreditsSessions}
              </p>
              <p className="mt-1 text-[11px] text-[#6a7673]">
                登录拦 {summary.authGateSessions} · 积分不足 {summary.insufficientCreditsSessions} · Stripe取消 {summary.canceledSessions}
              </p>
            </div>

            <div className="studio-surface rounded-2xl p-4">
              <div className="flex items-center justify-between text-xs text-[#5d6865]">
                <span>平均停留 / 滚动</span>
                <Clock className="h-4 w-4 text-teal-700" />
              </div>
              <p className="mt-2 font-mono text-2xl font-bold text-[#0e1413]">
                {summary.avgDwellSec}s
              </p>
              <p className="mt-1 text-[11px] text-[#6a7673]">
                弃单均停 {summary.abandonedAvgDwellSec}s · 滚动 {summary.avgScrollDepth}%
              </p>
            </div>

            <div className="studio-surface rounded-2xl p-4">
              <div className="flex items-center justify-between text-xs text-[#5d6865]">
                <span>成功转化</span>
                <Activity className="h-4 w-4 text-emerald-700" />
              </div>
              <p className="mt-2 font-mono text-2xl font-bold text-emerald-800">
                {summary.convertedSessions}
              </p>
              <p className="mt-1 text-[11px] text-[#6a7673]">
                会话转化率 {pct(summary.convertedSessions, summary.sessions)}
              </p>
            </div>
          </div>

          {/* Drop-off Reasons + Plan Hover/Click Matrix */}
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Ranked Drop-off Reasons */}
            <div className="studio-surface rounded-2xl p-5 lg:col-span-6">
              <h2 className="text-sm font-bold text-[#0e1413]">用户到底卡在哪里？（未转化原因排行）</h2>
              {summary.dropOffReasons.length === 0 ? (
                <p className="mt-4 text-xs text-[#6a7673]">暂无弃单记录，等有访客进入付款页后会自动统计。</p>
              ) : (
                <ul className="mt-4 space-y-3">
                  {summary.dropOffReasons.map((r) => (
                    <li key={r.reason}>
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-[#1b2422]">{r.reason}</span>
                        <span className="font-mono text-[#5d6865]">
                          {r.sessions} 次 ({Math.round(r.share * 100)}%)
                        </span>
                      </div>
                      <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#eef1ee]">
                        <div
                          className="h-full rounded-full bg-amber-600/80"
                          style={{ width: `${Math.max(4, Math.round(r.share * 100))}%` }}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Target Hover vs Click vs Auth Gate */}
            <div className="studio-surface rounded-2xl p-5 lg:col-span-6">
              <h2 className="text-sm font-bold text-[#0e1413]">各套餐/按钮：悬停犹豫 vs 点击 vs 拦截</h2>
              {summary.targetStats.length === 0 ? (
                <p className="mt-4 text-xs text-[#6a7673]">暂无套餐交互数据。</p>
              ) : (
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#eef1ee] text-[#6a7673]">
                        <th className="pb-2 font-medium">目标</th>
                        <th className="pb-2 text-right font-medium">悬停≥1.5s</th>
                        <th className="pb-2 text-right font-medium">点击</th>
                        <th className="pb-2 text-right font-medium">登录拦截</th>
                        <th className="pb-2 text-right font-medium">跳Stripe</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#f2f4f2]">
                      {summary.targetStats.map((t) => (
                        <tr key={t.target}>
                          <td className="py-2 font-medium text-[#0e1413]">
                            {TARGET_LABELS[t.target] ?? t.target}
                          </td>
                          <td className="py-2 text-right font-mono text-[#5d6865]">{t.hovers}</td>
                          <td className="py-2 text-right font-mono text-[#0e1413]">{t.clicks}</td>
                          <td className="py-2 text-right font-mono text-amber-700">{t.authGates}</td>
                          <td className="py-2 text-right font-mono text-emerald-700">
                            {t.redirects}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {summary.sectionViews.length > 0 && (
                <div className="mt-5 border-t border-[#eef1ee] pt-4">
                  <p className="text-xs font-semibold text-[#1b2422]">区块滚动曝光（有多少会话看到了）</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {summary.sectionViews.map((s) => (
                      <span
                        key={s.section}
                        className="rounded-lg border border-[#e3e7e3] bg-[#f7f9f7] px-2.5 py-1 text-[11px] text-[#3b4744]"
                      >
                        {SECTION_LABELS[s.section] ?? s.section}：
                        <strong className="font-mono text-[#0e1413]">{s.sessions}</strong>
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Recent Abandoned Sessions */}
          <div className="studio-surface rounded-2xl p-5">
            <h2 className="text-sm font-bold text-[#0e1413]">最近未转化离开会话（最多 25 条）</h2>
            {summary.recentAbandoned.length === 0 ? (
              <p className="mt-3 text-xs text-[#6a7673]">暂无记录。</p>
            ) : (
              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#eef1ee] text-[#6a7673]">
                      <th className="pb-2 font-medium">时间</th>
                      <th className="pb-2 font-medium">身份</th>
                      <th className="pb-2 text-right font-medium">停留</th>
                      <th className="pb-2 text-right font-medium">滚动</th>
                      <th className="pb-2 font-medium">离开前最后一步</th>
                      <th className="pb-2 font-medium">停留目标</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#f2f4f2]">
                    {summary.recentAbandoned.map((s) => (
                      <tr key={`${s.sessionId}-${s.createdAt}`}>
                        <td className="py-2 font-mono text-[11px] text-[#5d6865]">
                          {s.createdAt.slice(5, 16).replace("T", " ")}
                        </td>
                        <td className="py-2">
                          <span
                            className={cn(
                              "rounded-full px-2 py-0.5 text-[10px] font-medium",
                              s.isAuthenticated
                                ? "bg-teal-50 text-teal-800"
                                : "bg-stone-100 text-stone-600"
                            )}
                          >
                            {s.isAuthenticated ? "已登录" : "游客"}
                          </span>
                        </td>
                        <td className="py-2 text-right font-mono">{s.dwellSec}s</td>
                        <td className="py-2 text-right font-mono">{s.scrollDepth}%</td>
                        <td className="py-2 text-[#0e1413]">
                          {ACTION_LABELS[s.lastAction] ?? s.lastAction}
                        </td>
                        <td className="py-2 text-[#5d6865]">
                          {s.lastTarget ? (TARGET_LABELS[s.lastTarget] ?? SECTION_LABELS[s.lastTarget] ?? s.lastTarget) : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
