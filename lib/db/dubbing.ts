import { executeD1Query } from "@/lib/db/d1";
import {
  DUBBING_LANGUAGES,
  DUBBING_ORDER_STATUSES,
  DUBBING_PAID_STATUSES,
  DUBBING_PILOT,
  type DubbingContactChannel,
  type DubbingLanguage,
  type DubbingOrderStatus,
} from "@/lib/dubbing/config";

export interface DubbingTrack {
  id: string;
  order_id: string;
  language: DubbingLanguage;
  translated_text: string;
  voice_id: string | null;
  provider: string | null;
  speaking_rate: number;
  audio_url: string | null;
  r2_key: string | null;
  char_count: number;
  generation_count: number;
  cost_cny: number;
  translation_ok: boolean;
  pronunciation_ok: boolean;
  reviewer_note: string | null;
  updated_at: string;
}

export interface DubbingOrder {
  id: string;
  shop_name: string;
  contact_name: string | null;
  contact_channel: DubbingContactChannel;
  contact_value: string;
  shop_url: string | null;
  platform: string | null;
  product_category: string | null;
  target_languages: DubbingLanguage[];
  source_script: string;
  customer_notes: string | null;
  status: DubbingOrderStatus;
  lost_reason: string | null;
  price_cny: number;
  paid_at: string | null;
  delivered_at: string | null;
  generation_cost_cny: number;
  generation_cost_override_cny: number | null;
  /** Override if set, otherwise auto-tracked cost. */
  effective_generation_cost_cny: number;
  generation_chars: number;
  generation_count: number;
  human_minutes: number;
  parent_order_id: string | null;
  repurchased: boolean;
  satisfaction: number | null;
  admin_notes: string | null;
  source: string;
  utm_source: string | null;
  created_at: string;
  updated_at: string;
  tracks?: DubbingTrack[];
}

const num = (v: unknown, fallback = 0): number => {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : fallback;
};
const strOrNull = (v: unknown): string | null =>
  v === null || v === undefined || v === "" ? null : String(v);

function parseLanguages(raw: unknown): DubbingLanguage[] {
  try {
    const parsed = JSON.parse(String(raw ?? "[]")) as unknown;
    if (!Array.isArray(parsed)) return [...DUBBING_LANGUAGES];
    const langs = parsed.filter((l): l is DubbingLanguage =>
      (DUBBING_LANGUAGES as readonly string[]).includes(String(l))
    );
    return langs.length ? langs : [...DUBBING_LANGUAGES];
  } catch {
    return [...DUBBING_LANGUAGES];
  }
}

function mapOrder(row: Record<string, unknown>): DubbingOrder {
  const override =
    row.generation_cost_override_cny === null || row.generation_cost_override_cny === undefined
      ? null
      : num(row.generation_cost_override_cny);
  const autoCost = num(row.generation_cost_cny);
  return {
    id: String(row.id),
    shop_name: String(row.shop_name ?? ""),
    contact_name: strOrNull(row.contact_name),
    contact_channel: (String(row.contact_channel ?? "wechat") as DubbingContactChannel),
    contact_value: String(row.contact_value ?? ""),
    shop_url: strOrNull(row.shop_url),
    platform: strOrNull(row.platform),
    product_category: strOrNull(row.product_category),
    target_languages: parseLanguages(row.target_languages_json),
    source_script: String(row.source_script ?? ""),
    customer_notes: strOrNull(row.customer_notes),
    status: (String(row.status ?? "lead") as DubbingOrderStatus),
    lost_reason: strOrNull(row.lost_reason),
    price_cny: num(row.price_cny, 99),
    paid_at: strOrNull(row.paid_at),
    delivered_at: strOrNull(row.delivered_at),
    generation_cost_cny: autoCost,
    generation_cost_override_cny: override,
    effective_generation_cost_cny: override ?? autoCost,
    generation_chars: num(row.generation_chars),
    generation_count: num(row.generation_count),
    human_minutes: num(row.human_minutes),
    parent_order_id: strOrNull(row.parent_order_id),
    repurchased: num(row.repurchased) === 1,
    satisfaction:
      row.satisfaction === null || row.satisfaction === undefined ? null : num(row.satisfaction),
    admin_notes: strOrNull(row.admin_notes),
    source: String(row.source ?? "landing"),
    utm_source: strOrNull(row.utm_source),
    created_at: String(row.created_at ?? ""),
    updated_at: String(row.updated_at ?? ""),
  };
}

function mapTrack(row: Record<string, unknown>): DubbingTrack {
  return {
    id: String(row.id),
    order_id: String(row.order_id),
    language: String(row.language) as DubbingLanguage,
    translated_text: String(row.translated_text ?? ""),
    voice_id: strOrNull(row.voice_id),
    provider: strOrNull(row.provider),
    speaking_rate: num(row.speaking_rate, 1),
    audio_url: strOrNull(row.audio_url),
    r2_key: strOrNull(row.r2_key),
    char_count: num(row.char_count),
    generation_count: num(row.generation_count),
    cost_cny: num(row.cost_cny),
    translation_ok: num(row.translation_ok) === 1,
    pronunciation_ok: num(row.pronunciation_ok) === 1,
    reviewer_note: strOrNull(row.reviewer_note),
    updated_at: String(row.updated_at ?? ""),
  };
}

const NOW_SQL = "strftime('%Y-%m-%dT%H:%M:%fZ', 'now')";

export interface DubbingOrderInsertInput {
  id: string;
  shopName: string;
  contactName: string | null;
  contactChannel: DubbingContactChannel;
  contactValue: string;
  shopUrl: string | null;
  platform: string | null;
  productCategory: string | null;
  targetLanguages: DubbingLanguage[];
  sourceScript: string;
  customerNotes: string | null;
  status?: DubbingOrderStatus;
  priceCny?: number;
  paidAt?: string | null;
  adminNotes?: string | null;
  parentOrderId?: string | null;
  source: string;
  utmSource: string | null;
  clientIpHash: string | null;
}

export async function insertDubbingOrder(input: DubbingOrderInsertInput): Promise<void> {
  const status = input.status ?? "lead";
  const paidAt =
    input.paidAt ?? (DUBBING_PAID_STATUSES.includes(status) ? new Date().toISOString() : null);
  await executeD1Query(
    `INSERT INTO dubbing_orders (
      id, shop_name, contact_name, contact_channel, contact_value, shop_url, platform,
      product_category, target_languages_json, source_script, customer_notes, status,
      price_cny, paid_at, admin_notes, parent_order_id, source, utm_source, client_ip_hash
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      input.id,
      input.shopName,
      input.contactName,
      input.contactChannel,
      input.contactValue,
      input.shopUrl,
      input.platform,
      input.productCategory,
      JSON.stringify(input.targetLanguages),
      input.sourceScript,
      input.customerNotes,
      status,
      input.priceCny ?? DUBBING_PILOT.priceCny,
      paidAt,
      input.adminNotes ?? null,
      input.parentOrderId ?? null,
      input.source,
      input.utmSource,
      input.clientIpHash,
    ]
  );
}

export async function listDubbingOrders(): Promise<DubbingOrder[]> {
  const { results } = await executeD1Query(
    `SELECT * FROM dubbing_orders ORDER BY created_at DESC LIMIT 500`
  );
  return results.map(mapOrder);
}

export async function getDubbingOrder(id: string): Promise<DubbingOrder | null> {
  const { results } = await executeD1Query(`SELECT * FROM dubbing_orders WHERE id = ? LIMIT 1`, [
    id,
  ]);
  if (!results[0]) return null;
  const order = mapOrder(results[0]);
  const tracks = await executeD1Query(
    `SELECT * FROM dubbing_tracks WHERE order_id = ? ORDER BY language`,
    [id]
  );
  order.tracks = tracks.results.map(mapTrack);
  return order;
}

/** Number of paid pilot orders from distinct shops (drives the public slot counter). */
export async function countPaidDubbingShops(): Promise<number> {
  const placeholders = DUBBING_PAID_STATUSES.map(() => "?").join(", ");
  const { results } = await executeD1Query<{ n: number }>(
    `SELECT COUNT(DISTINCT lower(trim(contact_value))) AS n
       FROM dubbing_orders WHERE status IN (${placeholders})`,
    [...DUBBING_PAID_STATUSES]
  );
  return num(results[0]?.n);
}

export interface DubbingOrderPatch {
  shopName?: string;
  contactName?: string | null;
  contactChannel?: DubbingContactChannel;
  contactValue?: string;
  shopUrl?: string | null;
  platform?: string | null;
  productCategory?: string | null;
  targetLanguages?: DubbingLanguage[];
  sourceScript?: string;
  customerNotes?: string | null;
  status?: DubbingOrderStatus;
  lostReason?: string | null;
  priceCny?: number;
  generationCostOverrideCny?: number | null;
  humanMinutes?: number;
  repurchased?: boolean;
  satisfaction?: number | null;
  adminNotes?: string | null;
}

const PATCH_COLUMNS: Record<keyof DubbingOrderPatch, string> = {
  shopName: "shop_name",
  contactName: "contact_name",
  contactChannel: "contact_channel",
  contactValue: "contact_value",
  shopUrl: "shop_url",
  platform: "platform",
  productCategory: "product_category",
  targetLanguages: "target_languages_json",
  sourceScript: "source_script",
  customerNotes: "customer_notes",
  status: "status",
  lostReason: "lost_reason",
  priceCny: "price_cny",
  generationCostOverrideCny: "generation_cost_override_cny",
  humanMinutes: "human_minutes",
  repurchased: "repurchased",
  satisfaction: "satisfaction",
  adminNotes: "admin_notes",
};

export async function updateDubbingOrder(id: string, patch: DubbingOrderPatch): Promise<void> {
  const sets: string[] = [];
  const params: unknown[] = [];

  for (const [key, column] of Object.entries(PATCH_COLUMNS) as Array<
    [keyof DubbingOrderPatch, string]
  >) {
    if (!(key in patch) || patch[key] === undefined) continue;
    let value: unknown = patch[key];
    if (key === "targetLanguages") value = JSON.stringify(value);
    if (key === "repurchased") value = value ? 1 : 0;
    if (key === "humanMinutes") value = Math.max(0, Math.round(Number(value)));
    sets.push(`${column} = ?`);
    params.push(value);
  }

  if (patch.status && !(DUBBING_ORDER_STATUSES as readonly string[]).includes(patch.status)) {
    throw new Error(`Invalid status: ${patch.status}`);
  }
  if (patch.status && DUBBING_PAID_STATUSES.includes(patch.status)) {
    sets.push(`paid_at = COALESCE(paid_at, ${NOW_SQL})`);
  }
  if (patch.status === "delivered") {
    sets.push(`delivered_at = COALESCE(delivered_at, ${NOW_SQL})`);
  }
  if (!sets.length) return;

  sets.push(`updated_at = ${NOW_SQL}`);
  params.push(id);
  await executeD1Query(`UPDATE dubbing_orders SET ${sets.join(", ")} WHERE id = ?`, params);
}

export async function deleteDubbingOrder(id: string): Promise<void> {
  await executeD1Query(`DELETE FROM dubbing_tracks WHERE order_id = ?`, [id]);
  await executeD1Query(`DELETE FROM dubbing_orders WHERE id = ?`, [id]);
}

/** Adds upstream cost (TTS or machine translation) to an order's running total. */
export async function addDubbingOrderCost(
  orderId: string,
  costCny: number,
  charCount: number
): Promise<void> {
  await executeD1Query(
    `UPDATE dubbing_orders
        SET generation_cost_cny = generation_cost_cny + ?,
            generation_chars = generation_chars + ?,
            generation_count = generation_count + 1,
            updated_at = ${NOW_SQL}
      WHERE id = ?`,
    [costCny, Math.max(0, Math.round(charCount)), orderId]
  );
}

export interface DubbingTrackPatch {
  translatedText?: string;
  voiceId?: string | null;
  speakingRate?: number;
  translationOk?: boolean;
  pronunciationOk?: boolean;
  reviewerNote?: string | null;
}

async function ensureTrack(orderId: string, language: DubbingLanguage): Promise<void> {
  await executeD1Query(
    `INSERT INTO dubbing_tracks (id, order_id, language) VALUES (?, ?, ?)
       ON CONFLICT(order_id, language) DO NOTHING`,
    [crypto.randomUUID(), orderId, language]
  );
}

export async function upsertDubbingTrack(
  orderId: string,
  language: DubbingLanguage,
  patch: DubbingTrackPatch
): Promise<void> {
  await ensureTrack(orderId, language);
  const sets: string[] = [];
  const params: unknown[] = [];
  if (patch.translatedText !== undefined) {
    sets.push("translated_text = ?");
    params.push(patch.translatedText);
    // Editing the text invalidates the previous review.
    sets.push("translation_ok = CASE WHEN translated_text = ? THEN translation_ok ELSE 0 END");
    params.push(patch.translatedText);
  }
  if (patch.voiceId !== undefined) {
    sets.push("voice_id = ?");
    params.push(patch.voiceId);
  }
  if (patch.speakingRate !== undefined) {
    sets.push("speaking_rate = ?");
    params.push(patch.speakingRate);
  }
  if (patch.translationOk !== undefined) {
    sets.push("translation_ok = ?");
    params.push(patch.translationOk ? 1 : 0);
  }
  if (patch.pronunciationOk !== undefined) {
    sets.push("pronunciation_ok = ?");
    params.push(patch.pronunciationOk ? 1 : 0);
  }
  if (patch.reviewerNote !== undefined) {
    sets.push("reviewer_note = ?");
    params.push(patch.reviewerNote);
  }
  if (!sets.length) return;
  sets.push(`updated_at = ${NOW_SQL}`);
  params.push(orderId, language);
  await executeD1Query(
    `UPDATE dubbing_tracks SET ${sets.join(", ")} WHERE order_id = ? AND language = ?`,
    params
  );
}

export async function recordDubbingTrackGeneration(params: {
  orderId: string;
  language: DubbingLanguage;
  voiceId: string;
  provider: string;
  charCount: number;
  costCny: number;
  audioUrl: string | null;
  r2Key: string | null;
}): Promise<void> {
  await ensureTrack(params.orderId, params.language);
  await executeD1Query(
    `UPDATE dubbing_tracks
        SET voice_id = ?, provider = ?, audio_url = COALESCE(?, audio_url), r2_key = COALESCE(?, r2_key),
            char_count = char_count + ?, generation_count = generation_count + 1,
            cost_cny = cost_cny + ?, pronunciation_ok = 0, updated_at = ${NOW_SQL}
      WHERE order_id = ? AND language = ?`,
    [
      params.voiceId,
      params.provider,
      params.audioUrl,
      params.r2Key,
      Math.max(0, Math.round(params.charCount)),
      params.costCny,
      params.orderId,
      params.language,
    ]
  );
  await addDubbingOrderCost(params.orderId, params.costCny, params.charCount);
}

/** Creates a follow-up order for a returning customer and flags the parent as repurchased. */
export async function createDubbingRepurchase(parentId: string, newId: string): Promise<boolean> {
  const parent = await getDubbingOrder(parentId);
  if (!parent) return false;
  await insertDubbingOrder({
    id: newId,
    shopName: parent.shop_name,
    contactName: parent.contact_name,
    contactChannel: parent.contact_channel,
    contactValue: parent.contact_value,
    shopUrl: parent.shop_url,
    platform: parent.platform,
    productCategory: parent.product_category,
    targetLanguages: parent.target_languages,
    sourceScript: "",
    customerNotes: null,
    status: "contacted",
    priceCny: parent.price_cny,
    parentOrderId: parent.parent_order_id ?? parent.id,
    source: "repurchase",
    utmSource: null,
    clientIpHash: null,
  });
  await updateDubbingOrder(parentId, { repurchased: true });
  return true;
}
