import { executeD1Query } from "@/lib/db/d1";

export const CHECKOUT_EVENT_TYPES = [
  "page_view",
  "section_view",
  "plan_hover",
  "cta_click",
  "auth_gate",
  "credits_insufficient",
  "payment_toggle",
  "form_start",
  "form_field",
  "checkout_redirect",
  "checkout_error",
  "checkout_canceled",
  "checkout_success",
  "page_exit",
] as const;

export type CheckoutEventType = (typeof CHECKOUT_EVENT_TYPES)[number];

export interface CheckoutEventInsert {
  id: string;
  sessionId: string;
  pagePath: string;
  eventType: CheckoutEventType;
  target: string | null;
  dwellMs: number;
  scrollDepth: number;
  isAuthenticated: boolean;
  userId: string | null;
  metadata: Record<string, unknown>;
  clientIpHash: string | null;
}

export async function insertCheckoutEvents(events: CheckoutEventInsert[]): Promise<void> {
  for (const ev of events) {
    await executeD1Query(
      `INSERT INTO checkout_events (
        id, session_id, page_path, event_type, target,
        dwell_ms, scroll_depth, is_authenticated, user_id,
        metadata_json, client_ip_hash
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        ev.id,
        ev.sessionId,
        ev.pagePath,
        ev.eventType,
        ev.target,
        Math.max(0, Math.min(3_600_000, Math.round(ev.dwellMs))),
        Math.max(0, Math.min(100, Math.round(ev.scrollDepth))),
        ev.isAuthenticated ? 1 : 0,
        ev.userId,
        JSON.stringify(ev.metadata ?? {}),
        ev.clientIpHash,
      ]
    );
  }
}

export interface CheckoutEventRow {
  session_id: string;
  page_path: string;
  event_type: CheckoutEventType;
  target: string | null;
  dwell_ms: number;
  scroll_depth: number;
  is_authenticated: number;
  metadata_json: string;
  created_at: string;
}

export interface FunnelPageSummary {
  pageGroup: "pricing" | "dubbing";
  sessions: number;
  engagedSessions: number; // dwell >= 10s
  ctaSessions: number;
  authGateSessions: number;
  insufficientCreditsSessions: number;
  canceledSessions: number;
  convertedSessions: number;
  avgDwellSec: number;
  avgScrollDepth: number;
  abandonedAvgDwellSec: number;
  /** Ranked hesitation / drop-off reasons across non-converted sessions */
  dropOffReasons: Array<{ reason: string; sessions: number; share: number }>;
  /** Per-target hover / click / auth-gate / redirect breakdown */
  targetStats: Array<{
    target: string;
    hovers: number;
    clicks: number;
    authGates: number;
    redirects: number;
  }>;
  /** Section visibility counts */
  sectionViews: Array<{ section: string; sessions: number }>;
  /** Most recent non-converted sessions for qualitative inspection */
  recentAbandoned: Array<{
    sessionId: string;
    pagePath: string;
    isAuthenticated: boolean;
    dwellSec: number;
    scrollDepth: number;
    lastAction: string;
    lastTarget: string | null;
    createdAt: string;
  }>;
}

export interface FunnelDashboardData {
  days: number;
  totalEvents: number;
  pricing: FunnelPageSummary;
  dubbing: FunnelPageSummary;
}

function classifyPageGroup(pagePath: string): "pricing" | "dubbing" {
  return pagePath.includes("dubbing") ? "dubbing" : "pricing";
}

function summarizePageGroup(
  pageGroup: "pricing" | "dubbing",
  rows: CheckoutEventRow[]
): FunnelPageSummary {
  const bySession = new Map<string, CheckoutEventRow[]>();
  for (const r of rows) {
    const list = bySession.get(r.session_id);
    if (list) list.push(r);
    else bySession.set(r.session_id, [r]);
  }

  let engagedSessions = 0;
  let ctaSessions = 0;
  let authGateSessions = 0;
  let insufficientCreditsSessions = 0;
  let canceledSessions = 0;
  let convertedSessions = 0;
  let totalDwellMs = 0;
  let totalScroll = 0;
  let abandonedDwellMs = 0;
  let abandonedCount = 0;

  const dropOffCounts = new Map<string, number>();
  const sectionSessionSets = new Map<string, Set<string>>();
  const targetMap = new Map<
    string,
    { hovers: number; clicks: number; authGates: number; redirects: number }
  >();
  const recentAbandoned: FunnelPageSummary["recentAbandoned"] = [];

  const bumpTarget = (
    target: string | null,
    field: "hovers" | "clicks" | "authGates" | "redirects"
  ) => {
    if (!target) return;
    const cur = targetMap.get(target) ?? {
      hovers: 0,
      clicks: 0,
      authGates: 0,
      redirects: 0,
    };
    cur[field] += 1;
    targetMap.set(target, cur);
  };

  for (const [sessionId, events] of bySession) {
    let maxDwell = 0;
    let maxScroll = 0;
    let isAuth = false;
    let hasCta = false;
    let hasAuthGate = false;
    let hasInsufficient = false;
    let hasCanceled = false;
    let hasConverted = false;
    let hasFormStart = false;
    let lastField: string | null = null;
    let lastAction = "page_view";
    let lastTarget: string | null = null;
    const first = events[0];

    for (const ev of events) {
      if (ev.dwell_ms > maxDwell) maxDwell = ev.dwell_ms;
      if (ev.scroll_depth > maxScroll) maxScroll = ev.scroll_depth;
      if (ev.is_authenticated === 1) isAuth = true;

      if (ev.event_type === "section_view" && ev.target) {
        let s = sectionSessionSets.get(ev.target);
        if (!s) {
          s = new Set();
          sectionSessionSets.set(ev.target, s);
        }
        s.add(sessionId);
      } else if (ev.event_type === "plan_hover") {
        bumpTarget(ev.target, "hovers");
      } else if (ev.event_type === "cta_click") {
        hasCta = true;
        bumpTarget(ev.target, "clicks");
      } else if (ev.event_type === "auth_gate") {
        hasAuthGate = true;
        bumpTarget(ev.target, "authGates");
      } else if (ev.event_type === "credits_insufficient") {
        hasInsufficient = true;
      } else if (ev.event_type === "checkout_canceled") {
        hasCanceled = true;
      } else if (ev.event_type === "checkout_redirect") {
        bumpTarget(ev.target, "redirects");
        // Redirecting to Stripe counts as checkout intent; actual completion is checkout_success
      } else if (ev.event_type === "checkout_success") {
        hasConverted = true;
      } else if (ev.event_type === "form_start") {
        hasFormStart = true;
      } else if (ev.event_type === "form_field" && ev.target) {
        hasFormStart = true;
        lastField = ev.target;
      }

      if (ev.event_type !== "page_exit") {
        lastAction = ev.event_type;
        if (ev.target) lastTarget = ev.target;
      }
    }

    if (maxDwell >= 10_000) engagedSessions += 1;
    if (hasCta) ctaSessions += 1;
    if (hasAuthGate) authGateSessions += 1;
    if (hasInsufficient) insufficientCreditsSessions += 1;
    if (hasCanceled) canceledSessions += 1;
    if (hasConverted) convertedSessions += 1;

    totalDwellMs += maxDwell;
    totalScroll += maxScroll;

    if (!hasConverted) {
      abandonedCount += 1;
      abandonedDwellMs += maxDwell;

      // Classify the primary hesitation / drop-off reason for this abandoned session
      let reason: string;
      if (hasCanceled) {
        reason = "跳去 Stripe 收银台后取消返回";
      } else if (hasAuthGate) {
        reason = "点购买时被「需要先登录」劝退";
      } else if (hasInsufficient) {
        reason = "选积分支付但余额不足离开";
      } else if (hasFormStart) {
        reason = lastField
          ? `表单填到「${lastField}」后放弃`
          : "开始填表但未提交";
      } else if (hasCta) {
        reason = "点击购买按钮后未完成付款";
      } else if (maxDwell < 5_000) {
        reason = "5 秒内快速跳出（未看价格）";
      } else if (maxDwell >= 15_000) {
        reason = "停留超 15 秒对比价格但未点购买（价格/价值犹豫）";
      } else {
        reason = "浏览页面但未点击下单";
      }

      dropOffCounts.set(reason, (dropOffCounts.get(reason) ?? 0) + 1);
      recentAbandoned.push({
        sessionId: sessionId.slice(0, 8),
        pagePath: first.page_path,
        isAuthenticated: isAuth,
        dwellSec: Math.round(maxDwell / 1000),
        scrollDepth: maxScroll,
        lastAction,
        lastTarget,
        createdAt: first.created_at,
      });
    }
  }

  const sessions = bySession.size;
  const dropOffReasons = Array.from(dropOffCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([reason, count]) => ({
      reason,
      sessions: count,
      share: abandonedCount > 0 ? count / abandonedCount : 0,
    }));

  const targetStats = Array.from(targetMap.entries())
    .map(([target, st]) => ({ target, ...st }))
    .sort((a, b) => b.clicks + b.hovers - (a.clicks + a.hovers));

  const sectionViews = Array.from(sectionSessionSets.entries())
    .map(([section, set]) => ({ section, sessions: set.size }))
    .sort((a, b) => b.sessions - a.sessions);

  recentAbandoned.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return {
    pageGroup,
    sessions,
    engagedSessions,
    ctaSessions,
    authGateSessions,
    insufficientCreditsSessions,
    canceledSessions,
    convertedSessions,
    avgDwellSec: sessions > 0 ? Math.round(totalDwellMs / sessions / 1000) : 0,
    avgScrollDepth: sessions > 0 ? Math.round(totalScroll / sessions) : 0,
    abandonedAvgDwellSec:
      abandonedCount > 0 ? Math.round(abandonedDwellMs / abandonedCount / 1000) : 0,
    dropOffReasons,
    targetStats,
    sectionViews,
    recentAbandoned: recentAbandoned.slice(0, 25),
  };
}

export async function getFunnelDashboardData(days = 14): Promise<FunnelDashboardData> {
  const safeDays = Math.max(1, Math.min(90, Math.round(days)));
  const sinceIso = new Date(Date.now() - safeDays * 86_400_000).toISOString();

  const { results } = await executeD1Query<CheckoutEventRow>(
    `SELECT session_id, page_path, event_type, target, dwell_ms, scroll_depth,
            is_authenticated, metadata_json, created_at
       FROM checkout_events
      WHERE created_at >= ?
      ORDER BY created_at ASC
      LIMIT 10000`,
    [sinceIso]
  );

  const pricingRows: CheckoutEventRow[] = [];
  const dubbingRows: CheckoutEventRow[] = [];
  for (const r of results) {
    if (classifyPageGroup(r.page_path) === "dubbing") dubbingRows.push(r);
    else pricingRows.push(r);
  }

  return {
    days: safeDays,
    totalEvents: results.length,
    pricing: summarizePageGroup("pricing", pricingRows),
    dubbing: summarizePageGroup("dubbing", dubbingRows),
  };
}
