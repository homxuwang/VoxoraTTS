/**
 * Pure pilot KPI calculator (no runtime imports so it can run in the browser,
 * on the server, and under `node --test` with type stripping).
 */
import type { DubbingOrderStatus } from "./config";

export interface DubbingMetricsOrderInput {
  contact_value: string;
  status: DubbingOrderStatus;
  price_cny: number;
  effective_generation_cost_cny: number;
  human_minutes: number;
  repurchased: boolean;
  parent_order_id: string | null;
  created_at: string;
}

export interface DubbingPilotMetrics {
  shops: number;
  leadsOpen: number;
  paidShops: number;
  paidOrders: number;
  conversionRate: number;
  revenueCny: number;
  generationCostCny: number;
  avgGenerationCostCny: number;
  humanMinutes: number;
  avgHumanMinutes: number;
  humanCostCny: number;
  grossProfitCny: number;
  grossMarginRate: number;
  /** Paid revenue minus generation cost only (before labour). */
  contributionPerOrderCny: number;
  repeatShops: number;
  repurchaseRate: number;
  lostOrders: number;
}

const PAID: ReadonlySet<string> = new Set(["paid", "in_production", "delivered"]);
const OPEN: ReadonlySet<string> = new Set(["lead", "contacted", "sample_sent"]);

export function customerKey(contactValue: string): string {
  return contactValue.trim().toLowerCase();
}

const round2 = (n: number) => Math.round(n * 100) / 100;

export function computeDubbingMetrics(
  orders: readonly DubbingMetricsOrderInput[],
  humanCnyPerHour: number
): DubbingPilotMetrics {
  const shopSet = new Set<string>();
  const paidByShop = new Map<string, number>();
  const flaggedRepeat = new Set<string>();

  let paidOrders = 0;
  let revenue = 0;
  let genCost = 0;
  let minutes = 0;
  let leadsOpen = 0;
  let lost = 0;

  for (const o of orders) {
    const key = customerKey(o.contact_value);
    shopSet.add(key);
    if (OPEN.has(o.status)) leadsOpen += 1;
    if (o.status === "lost") lost += 1;
    // Cost and labour count for every order that consumed work, paid or not
    // (free samples are part of the customer acquisition cost).
    genCost += Math.max(0, o.effective_generation_cost_cny);
    minutes += Math.max(0, o.human_minutes);
    if (PAID.has(o.status)) {
      paidOrders += 1;
      revenue += Math.max(0, o.price_cny);
      paidByShop.set(key, (paidByShop.get(key) ?? 0) + 1);
      if (o.repurchased) flaggedRepeat.add(key);
    }
  }

  const paidShops = paidByShop.size;
  let repeatShops = 0;
  for (const [key, count] of paidByShop) {
    if (count >= 2 || flaggedRepeat.has(key)) repeatShops += 1;
  }

  const humanCost = (minutes / 60) * Math.max(0, humanCnyPerHour);
  const gross = revenue - genCost - humanCost;

  return {
    shops: shopSet.size,
    leadsOpen,
    paidShops,
    paidOrders,
    conversionRate: shopSet.size ? paidShops / shopSet.size : 0,
    revenueCny: round2(revenue),
    generationCostCny: round2(genCost),
    avgGenerationCostCny: paidOrders ? round2(genCost / paidOrders) : 0,
    humanMinutes: minutes,
    avgHumanMinutes: paidOrders ? Math.round(minutes / paidOrders) : 0,
    humanCostCny: round2(humanCost),
    grossProfitCny: round2(gross),
    grossMarginRate: revenue > 0 ? gross / revenue : 0,
    contributionPerOrderCny: paidOrders ? round2((revenue - genCost) / paidOrders) : 0,
    repeatShops,
    repurchaseRate: paidShops ? repeatShops / paidShops : 0,
    lostOrders: lost,
  };
}

export interface PilotWindow {
  start: Date;
  end: Date;
  dayIndex: number;
  durationDays: number;
  finished: boolean;
}

/**
 * Pilot window: `startIso` if given, else the first order's creation date, else today.
 */
export function computePilotWindow(
  orders: readonly { created_at: string }[],
  durationDays: number,
  startIso?: string | null,
  now: Date = new Date()
): PilotWindow {
  let start: Date | null = null;
  if (startIso) {
    const d = new Date(startIso);
    if (!Number.isNaN(d.getTime())) start = d;
  }
  if (!start) {
    const times = orders
      .map((o) => new Date(o.created_at).getTime())
      .filter((t) => Number.isFinite(t));
    start = times.length ? new Date(Math.min(...times)) : now;
  }
  const end = new Date(start.getTime() + durationDays * 86_400_000);
  const dayIndex = Math.max(1, Math.floor((now.getTime() - start.getTime()) / 86_400_000) + 1);
  return { start, end, dayIndex: Math.min(dayIndex, durationDays), durationDays, finished: now >= end };
}
