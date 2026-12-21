"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  Coins,
  Copy,
  Download,
  Languages,
  Loader2,
  Lock,
  Play,
  Plus,
  RefreshCw,
  Repeat,
  Save,
  Shield,
  Sparkles,
  Square,
  Trash2,
  Users,
  Volume2,
} from "lucide-react";
import type { DubbingOrder, DubbingTrack } from "@/lib/db/dubbing";
import {
  DUBBING_CONTACT_CHANNELS,
  DUBBING_CONTACT_LABELS,
  DUBBING_LANGUAGE_META,
  DUBBING_LANGUAGES,
  DUBBING_ORDER_STATUSES,
  DUBBING_PAID_STATUSES,
  DUBBING_PILOT,
  DUBBING_PLATFORMS,
  DUBBING_STATUS_LABELS,
  DUBBING_VOICE_CHOICES,
  getDefaultDubbingVoice,
  type DubbingContactChannel,
  type DubbingLanguage,
  type DubbingOrderStatus,
} from "@/lib/dubbing/config";
import { computeDubbingMetrics, computePilotWindow } from "@/lib/dubbing/metrics";
import { useAuth } from "./AuthProvider";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { cn } from "@/lib/utils";

interface AdminDubbingClientProps {
  initialAuthorized: boolean;
  adminConfigured: boolean;
  currentUserEmail: string | null;
}

type StatusFilter = "all" | "open" | "paid" | "lost";

const STATUS_BADGE_CLASS: Record<DubbingOrderStatus, string> = {
  lead: "bg-sky-50 text-sky-800 border-sky-200",
  contacted: "bg-indigo-50 text-indigo-800 border-indigo-200",
  sample_sent: "bg-amber-50 text-amber-800 border-amber-200",
  paid: "bg-emerald-50 text-emerald-800 border-emerald-200",
  in_production: "bg-teal-50 text-teal-800 border-teal-200",
  delivered: "bg-emerald-100 text-emerald-900 border-emerald-300",
  lost: "bg-stone-100 text-stone-600 border-stone-200",
};

function fmtCny(n: number): string {
  return `¥${n.toFixed(n < 10 && n !== Math.round(n) ? 2 : 0)}`;
}

function fmtPct(ratio: number): string {
  return `${Math.round(ratio * 100)}%`;
}

function csvEscape(v: unknown): string {
  const s = String(v ?? "");
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function AdminDubbingClient({
  initialAuthorized,
  adminConfigured,
  currentUserEmail,
}: AdminDubbingClientProps) {
  const { user, openAuthModal } = useAuth();
  const [authorized, setAuthorized] = useState(initialAuthorized);
  const [orders, setOrders] = useState<DubbingOrder[]>([]);
  const [pilotStart, setPilotStart] = useState<string | null>(null);
  const [loading, setLoading] = useState(initialAuthorized);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const [filter, setFilter] = useState<StatusFilter>("all");
  const [hourlyRate, setHourlyRate] = useState<number>(100);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<DubbingOrder | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  // Manual create modal toggle & fields
  const [showCreate, setShowCreate] = useState(false);
  const [newShopName, setNewShopName] = useState("");
  const [newContactChannel, setNewContactChannel] = useState<DubbingContactChannel>("wechat");
  const [newContactValue, setNewContactValue] = useState("");
  const [newPlatform, setNewPlatform] = useState(DUBBING_PLATFORMS[0]);
  const [newCategory, setNewCategory] = useState("");
  const [newScript, setNewScript] = useState("");
  const [creating, setCreating] = useState(false);

  // Order form drafts
  const [draftStatus, setDraftStatus] = useState<DubbingOrderStatus>("lead");
  const [draftPrice, setDraftPrice] = useState<string>(String(DUBBING_PILOT.priceCny));
  const [draftCostOverride, setDraftCostOverride] = useState<string>("");
  const [draftHumanMinutes, setDraftHumanMinutes] = useState<string>("0");
  const [draftRepurchased, setDraftRepurchased] = useState(false);
  const [draftSatisfaction, setDraftSatisfaction] = useState<string>("");
  const [draftLostReason, setDraftLostReason] = useState("");
  const [draftScript, setDraftScript] = useState("");
  const [draftAdminNotes, setDraftAdminNotes] = useState("");
  const [savingOrder, setSavingOrder] = useState(false);

  // Live stopwatch for human review minutes
  const [timerStartedAt, setTimerStartedAt] = useState<number | null>(null);
  const [timerElapsedSec, setTimerElapsedSec] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Track drafts & busy state per language
  const [activeLang, setActiveLang] = useState<DubbingLanguage>("en");
  const [trackDrafts, setTrackDrafts] = useState<
    Record<
      DubbingLanguage,
      {
        translatedText: string;
        voiceId: string;
        speakingRate: number;
        translationOk: boolean;
        pronunciationOk: boolean;
        reviewerNote: string;
      }
    >
  >(() => ({
    en: {
      translatedText: "",
      voiceId: getDefaultDubbingVoice("en"),
      speakingRate: 1,
      translationOk: false,
      pronunciationOk: false,
      reviewerNote: "",
    },
    ja: {
      translatedText: "",
      voiceId: getDefaultDubbingVoice("ja"),
      speakingRate: 1,
      translationOk: false,
      pronunciationOk: false,
      reviewerNote: "",
    },
    ko: {
      translatedText: "",
      voiceId: getDefaultDubbingVoice("ko"),
      speakingRate: 1,
      translationOk: false,
      pronunciationOk: false,
      reviewerNote: "",
    },
  }));
  const [inlineAudios, setInlineAudios] = useState<Partial<Record<DubbingLanguage, string>>>({});
  const [trackBusy, setTrackBusy] = useState<Partial<Record<DubbingLanguage, string>>>({});
  const [copiedSummary, setCopiedSummary] = useState(false);

  // Persist hourly rate locally
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("voxora_dubbing_hourly_cny");
      if (saved) {
        const n = Number(saved);
        if (Number.isFinite(n) && n >= 0) setHourlyRate(n);
      }
    } catch {
      // ignore
    }
  }, []);

  const updateHourlyRate = (value: number) => {
    const safe = Number.isFinite(value) && value >= 0 ? value : 0;
    setHourlyRate(safe);
    try {
      window.localStorage.setItem("voxora_dubbing_hourly_cny", String(safe));
    } catch {
      // ignore
    }
  };

  // Stopwatch tick
  useEffect(() => {
    if (timerStartedAt === null) {
      if (timerRef.current) clearInterval(timerRef.current);
      timerRef.current = null;
      return;
    }
    timerRef.current = setInterval(() => {
      setTimerElapsedSec(Math.floor((Date.now() - timerStartedAt) / 1000));
    }, 1000);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [timerStartedAt]);

  const hydrateDetail = useCallback((order: DubbingOrder) => {
    setDetail(order);
    setDraftStatus(order.status);
    setDraftPrice(String(order.price_cny));
    setDraftCostOverride(
      order.generation_cost_override_cny === null ? "" : String(order.generation_cost_override_cny)
    );
    setDraftHumanMinutes(String(order.human_minutes));
    setDraftRepurchased(order.repurchased);
    setDraftSatisfaction(order.satisfaction === null ? "" : String(order.satisfaction));
    setDraftLostReason(order.lost_reason ?? "");
    setDraftScript(order.source_script);
    setDraftAdminNotes(order.admin_notes ?? "");

    const byLang = new Map<DubbingLanguage, DubbingTrack>(
      (order.tracks ?? []).map((t) => [t.language, t])
    );
    setTrackDrafts({
      en: {
        translatedText: byLang.get("en")?.translated_text ?? "",
        voiceId: byLang.get("en")?.voice_id ?? getDefaultDubbingVoice("en"),
        speakingRate: byLang.get("en")?.speaking_rate ?? 1,
        translationOk: byLang.get("en")?.translation_ok ?? false,
        pronunciationOk: byLang.get("en")?.pronunciation_ok ?? false,
        reviewerNote: byLang.get("en")?.reviewer_note ?? "",
      },
      ja: {
        translatedText: byLang.get("ja")?.translated_text ?? "",
        voiceId: byLang.get("ja")?.voice_id ?? getDefaultDubbingVoice("ja"),
        speakingRate: byLang.get("ja")?.speaking_rate ?? 1,
        translationOk: byLang.get("ja")?.translation_ok ?? false,
        pronunciationOk: byLang.get("ja")?.pronunciation_ok ?? false,
        reviewerNote: byLang.get("ja")?.reviewer_note ?? "",
      },
      ko: {
        translatedText: byLang.get("ko")?.translated_text ?? "",
        voiceId: byLang.get("ko")?.voice_id ?? getDefaultDubbingVoice("ko"),
        speakingRate: byLang.get("ko")?.speaking_rate ?? 1,
        translationOk: byLang.get("ko")?.translation_ok ?? false,
        pronunciationOk: byLang.get("ko")?.pronunciation_ok ?? false,
        reviewerNote: byLang.get("ko")?.reviewer_note ?? "",
      },
    });
  }, []);

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/dubbing/orders", { cache: "no-store" });
      if (res.status === 401 || res.status === 403) {
        setAuthorized(false);
        return;
      }
      const data = (await res.json().catch(() => ({}))) as {
        orders?: DubbingOrder[];
        pilotStart?: string | null;
        error?: string;
      };
      if (!res.ok) {
        setError(data.error || "加载订单失败");
        return;
      }
      setAuthorized(true);
      setOrders(data.orders ?? []);
      setPilotStart(data.pilotStart ?? null);
    } catch {
      setError("网络异常，无法加载试点订单。");
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchDetail = useCallback(
    async (id: string) => {
      setDetailLoading(true);
      setInlineAudios({});
      try {
        const res = await fetch(`/api/admin/dubbing/orders/${id}`, { cache: "no-store" });
        const data = (await res.json().catch(() => ({}))) as {
          order?: DubbingOrder;
          error?: string;
        };
        if (res.ok && data.order) {
          hydrateDetail(data.order);
        } else {
          setNotice({ type: "err", text: data.error || "加载订单详情失败" });
        }
      } catch {
        setNotice({ type: "err", text: "网络异常，加载详情失败" });
      } finally {
        setDetailLoading(false);
      }
    },
    [hydrateDetail]
  );

  useEffect(() => {
    if (authorized) {
      void fetchOrders();
    }
  }, [authorized, fetchOrders]);

  useEffect(() => {
    if (selectedId) {
      void fetchDetail(selectedId);
    } else {
      setDetail(null);
    }
  }, [selectedId, fetchDetail]);

  const metrics = useMemo(() => computeDubbingMetrics(orders, hourlyRate), [orders, hourlyRate]);
  const windowInfo = useMemo(
    () => computePilotWindow(orders, DUBBING_PILOT.durationDays, pilotStart),
    [orders, pilotStart]
  );

  const filteredOrders = useMemo(() => {
    if (filter === "all") return orders;
    if (filter === "open") {
      return orders.filter((o) => o.status === "lead" || o.status === "contacted" || o.status === "sample_sent");
    }
    if (filter === "paid") {
      return orders.filter((o) => DUBBING_PAID_STATUSES.includes(o.status));
    }
    return orders.filter((o) => o.status === "lost");
  }, [orders, filter]);

  const syncOrderIntoList = (updated: DubbingOrder) => {
    setOrders((prev) => prev.map((o) => (o.id === updated.id ? { ...o, ...updated } : o)));
  };

  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newShopName.trim() || !newContactValue.trim()) return;
    setCreating(true);
    setNotice(null);
    try {
      const res = await fetch("/api/admin/dubbing/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          shopName: newShopName.trim(),
          contactChannel: newContactChannel,
          contactValue: newContactValue.trim(),
          platform: newPlatform,
          productCategory: newCategory.trim(),
          sourceScript: newScript.trim(),
          status: "contacted",
          priceCny: DUBBING_PILOT.priceCny,
          source: "manual",
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { id?: string; error?: string };
      if (!res.ok) {
        setNotice({ type: "err", text: data.error || "创建失败" });
        return;
      }
      setShowCreate(false);
      setNewShopName("");
      setNewContactValue("");
      setNewCategory("");
      setNewScript("");
      await fetchOrders();
      if (data.id) setSelectedId(data.id);
      setNotice({ type: "ok", text: "已手动录入新线索" });
    } finally {
      setCreating(false);
    }
  };

  const handleSaveOrder = async () => {
    if (!detail) return;
    setSavingOrder(true);
    setNotice(null);
    try {
      const parsedPrice = Number.parseFloat(draftPrice);
      const parsedMinutes = Number.parseInt(draftHumanMinutes, 10);
      const parsedOverride =
        draftCostOverride.trim() === "" ? null : Number.parseFloat(draftCostOverride);
      const parsedSat =
        draftSatisfaction.trim() === "" ? null : Number.parseInt(draftSatisfaction, 10);

      const res = await fetch(`/api/admin/dubbing/orders/${detail.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: draftStatus,
          priceCny: Number.isFinite(parsedPrice) ? parsedPrice : detail.price_cny,
          generationCostOverrideCny:
            parsedOverride !== null && Number.isFinite(parsedOverride) ? parsedOverride : null,
          humanMinutes: Number.isFinite(parsedMinutes) ? Math.max(0, parsedMinutes) : 0,
          repurchased: draftRepurchased,
          satisfaction: parsedSat !== null && Number.isFinite(parsedSat) ? parsedSat : null,
          lostReason: draftLostReason.trim() || null,
          sourceScript: draftScript,
          adminNotes: draftAdminNotes.trim() || null,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        order?: DubbingOrder;
        error?: string;
      };
      if (!res.ok || !data.order) {
        setNotice({ type: "err", text: data.error || "保存失败" });
        return;
      }
      hydrateDetail(data.order);
      syncOrderIntoList(data.order);
      setNotice({ type: "ok", text: "订单已保存" });
    } finally {
      setSavingOrder(false);
    }
  };

  const handleRepurchase = async () => {
    if (!detail) return;
    setNotice(null);
    const res = await fetch(`/api/admin/dubbing/orders/${detail.id}/repurchase`, {
      method: "POST",
    });
    const data = (await res.json().catch(() => ({}))) as { id?: string; error?: string };
    if (!res.ok) {
      setNotice({ type: "err", text: data.error || "创建复购单失败" });
      return;
    }
    await fetchOrders();
    if (data.id) setSelectedId(data.id);
    setNotice({ type: "ok", text: "已记录复购并创建新单，原订单已标记为复购。" });
  };

  const handleDeleteOrder = async () => {
    if (!detail) return;
    if (!window.confirm(`确定删除「${detail.shop_name}」的这条记录吗？此操作不可撤销。`)) {
      return;
    }
    const res = await fetch(`/api/admin/dubbing/orders/${detail.id}`, { method: "DELETE" });
    if (!res.ok) {
      setNotice({ type: "err", text: "删除失败" });
      return;
    }
    setSelectedId(null);
    setDetail(null);
    await fetchOrders();
    setNotice({ type: "ok", text: "已删除记录" });
  };

  const handleToggleStopwatch = () => {
    if (timerStartedAt === null) {
      setTimerStartedAt(Date.now());
      setTimerElapsedSec(0);
    } else {
      const addedMinutes = Math.max(1, Math.round((Date.now() - timerStartedAt) / 60_000));
      const current = Number.parseInt(draftHumanMinutes, 10) || 0;
      setDraftHumanMinutes(String(current + addedMinutes));
      setTimerStartedAt(null);
      setTimerElapsedSec(0);
      setNotice({ type: "ok", text: `已累加人工耗时 +${addedMinutes} 分钟（别忘了点保存）` });
    }
  };

  const saveTrack = async (lang: DubbingLanguage) => {
    if (!detail) return false;
    const draft = trackDrafts[lang];
    setTrackBusy((prev) => ({ ...prev, [lang]: "saving" }));
    setNotice(null);
    try {
      const res = await fetch(`/api/admin/dubbing/orders/${detail.id}/tracks/${lang}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          translatedText: draft.translatedText,
          voiceId: draft.voiceId,
          speakingRate: draft.speakingRate,
          translationOk: draft.translationOk,
          pronunciationOk: draft.pronunciationOk,
          reviewerNote: draft.reviewerNote.trim() || null,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        order?: DubbingOrder;
        error?: string;
      };
      if (!res.ok || !data.order) {
        setNotice({ type: "err", text: data.error || "保存译文失败" });
        return false;
      }
      hydrateDetail(data.order);
      syncOrderIntoList(data.order);
      setNotice({ type: "ok", text: `${DUBBING_LANGUAGE_META[lang].labelZh}译文与核对状态已保存` });
      return true;
    } finally {
      setTrackBusy((prev) => ({ ...prev, [lang]: undefined }));
    }
  };

  const runTrackAction = async (lang: DubbingLanguage, action: "translate" | "generate") => {
    if (!detail) return;
    setNotice(null);

    // Ensure latest Chinese script or translated text is saved before calling upstream
    if (action === "translate" && draftScript !== detail.source_script) {
      await handleSaveOrder();
    }
    if (action === "generate") {
      const ok = await saveTrack(lang);
      if (!ok) return;
    }

    setTrackBusy((prev) => ({ ...prev, [lang]: action }));
    try {
      const draft = trackDrafts[lang];
      const res = await fetch(`/api/admin/dubbing/orders/${detail.id}/tracks/${lang}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          voiceId: draft.voiceId,
          speakingRate: draft.speakingRate,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        order?: DubbingOrder;
        costCny?: number;
        inlineAudio?: string | null;
        error?: string;
      };
      if (!res.ok || !data.order) {
        setNotice({ type: "err", text: data.error || "操作失败" });
        return;
      }
      hydrateDetail(data.order);
      syncOrderIntoList(data.order);
      if (data.inlineAudio) {
        setInlineAudios((prev) => ({ ...prev, [lang]: data.inlineAudio ?? undefined }));
      }
      const costText =
        typeof data.costCny === "number" ? `（已计入生成成本 ¥${data.costCny.toFixed(4)}）` : "";
      setNotice({
        type: "ok",
        text:
          action === "translate"
            ? `${DUBBING_LANGUAGE_META[lang].labelZh}机器初译完成，请人工核对${costText}`
            : `${DUBBING_LANGUAGE_META[lang].labelZh}配音 MP3 已生成，请试听核对发音${costText}`,
      });
    } finally {
      setTrackBusy((prev) => ({ ...prev, [lang]: undefined }));
    }
  };

  const handleCopyDeliverySummary = async () => {
    if (!detail) return;
    const byLang = new Map((detail.tracks ?? []).map((t) => [t.language, t]));
    const lines: string[] = [
      `【VoxoraTTS 三语配音包交付】${detail.shop_name}`,
      "",
    ];
    for (const lang of detail.target_languages) {
      const meta = DUBBING_LANGUAGE_META[lang];
      const t = byLang.get(lang);
      lines.push(`${meta.flag} ${meta.labelZh}（${meta.label}）`);
      lines.push(`译文：${t?.translated_text || "（待补充）"}`);
      lines.push(`音频：${t?.audio_url || "（本地生成，请直接发送 MP3 文件）"}`);
      if (t?.reviewer_note) lines.push(`校对备注：${t.reviewer_note}`);
      lines.push("");
    }
    lines.push("如需调整发音、语速或措辞，本次含 1 次免费修改，直接回复告诉我即可。");

    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setCopiedSummary(true);
      setTimeout(() => setCopiedSummary(false), 2000);
    } catch {
      setNotice({ type: "err", text: "复制失败，请检查浏览器剪贴板权限。" });
    }
  };

  const handleExportCsv = () => {
    const header = [
      "ID",
      "创建时间",
      "店铺名",
      "平台",
      "品类",
      "渠道",
      "联系方式",
      "状态",
      "售价(CNY)",
      "生成成本(CNY)",
      "生成字符数",
      "生成次数",
      "人工耗时(分钟)",
      "是否复购",
      "满意度",
      "来源",
      "备注",
    ];
    const rows = orders.map((o) => [
      o.id,
      o.created_at,
      o.shop_name,
      o.platform ?? "",
      o.product_category ?? "",
      DUBBING_CONTACT_LABELS[o.contact_channel],
      o.contact_value,
      DUBBING_STATUS_LABELS[o.status],
      o.price_cny,
      o.effective_generation_cost_cny,
      o.generation_chars,
      o.generation_count,
      o.human_minutes,
      o.repurchased ? "是" : "否",
      o.satisfaction ?? "",
      o.source,
      o.admin_notes ?? "",
    ]);
    const csv =
      "\uFEFF" + [header, ...rows].map((r) => r.map(csvEscape).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `voxora-dubbing-pilot-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // --- Auth gates (matching /admin) ---
  if (!user && !authorized) {
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center">
        <div className="studio-surface rounded-2xl p-8">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#0e1b1a] text-teal-300 shadow-xs">
            <Lock className="h-5 w-5" />
          </span>
          <h1 className="mt-4 text-xl font-bold text-[#0e1413]">需要管理员登录</h1>
          <p className="mt-2 text-sm text-[#5d6865]">
            请使用配置在 ADMIN_EMAILS 环境变量中的管理员账号登录以访问跨境配音试点台账。
          </p>
          <Button className="mt-6" onClick={() => openAuthModal("login", "/admin/dubbing")}>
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
            {!adminConfigured ? "尚未配置管理员白名单" : "无权访问试点后台"}
          </h1>
          <p className="mt-2 text-sm text-[#5d6865]">
            {!adminConfigured
              ? "请在环境变量中设置 ADMIN_EMAILS 后重启或重新部署。"
              : `当前账号（${user?.email || currentUserEmail || "未知"}）不在 ADMIN_EMAILS 白名单中。`}
          </p>
        </div>
      </div>
    );
  }

  const activeTrack = detail?.tracks?.find((t) => t.language === activeLang) ?? null;
  const activeDraft = trackDrafts[activeLang];
  const activeAudioSrc = inlineAudios[activeLang] || activeTrack?.audio_url || null;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/admin"
              className="inline-flex items-center gap-1 text-xs text-[#5d6865] hover:text-[#0e1413]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              返回总后台
            </Link>
            <span className="text-[#cfd5cf]">/</span>
            <Link
              href="/dubbing"
              target="_blank"
              className="text-xs font-medium text-teal-800 hover:underline"
            >
              打开对外落地页 /dubbing ↗
            </Link>
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-[#0e1413]">
              跨境电商三语配音 · 两周试点台账
            </h1>
            <Badge variant="free" className="border-teal-700/30 bg-teal-50 font-mono text-xs text-teal-900">
              Day {windowInfo.dayIndex}/{windowInfo.durationDays}
              {windowInfo.finished ? " · 已到期" : ""}
            </Badge>
            <Badge
              variant={
                metrics.paidShops >= DUBBING_PILOT.targetPaidShopsMin ? "success" : "secondary"
              }
              className={cn(
                "font-mono text-xs",
                metrics.paidShops >= DUBBING_PILOT.targetPaidShopsMin
                  ? "border-emerald-300 bg-emerald-50 text-emerald-900"
                  : "border-amber-300 bg-amber-50 text-amber-900"
              )}
            >
              目标 {metrics.paidShops}/{DUBBING_PILOT.targetPaidShopsMin}–{DUBBING_PILOT.targetPaidShopsMax} 家付费
            </Badge>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex items-center gap-1.5 rounded-xl border border-[#d8ddd8] bg-white px-2.5 py-1.5 text-xs text-[#495552]">
            <span>人工时薪</span>
            <input
              type="number"
              min={0}
              step={10}
              value={hourlyRate}
              onChange={(e) => updateHourlyRate(Number(e.target.value))}
              className="w-16 rounded border border-[#e3e7e3] px-1.5 py-0.5 text-right font-mono text-xs text-[#0e1413]"
            />
            <span>元/时</span>
          </label>
          <Button variant="outline" size="sm" onClick={handleExportCsv} disabled={!orders.length}>
            <Download className="h-3.5 w-3.5" />
            导出 CSV
          </Button>
          <Button variant="accent" size="sm" onClick={() => setShowCreate((v) => !v)}>
            <Plus className="h-3.5 w-3.5" />
            手动录入线索
          </Button>
          <Button variant="outline" size="sm" onClick={() => void fetchOrders()} disabled={loading}>
            <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} />
            刷新
          </Button>
        </div>
      </div>

      {error && (
        <div className="mt-4 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div
          className={cn(
            "mt-4 flex items-center justify-between gap-2 rounded-xl border px-4 py-2.5 text-xs",
            notice.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-red-200 bg-red-50 text-red-800"
          )}
        >
          <span>{notice.text}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-current/70 hover:text-current cursor-pointer"
          >
            关闭
          </button>
        </div>
      )}

      {/* 5 Pilot KPI Cards */}
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="studio-surface rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-[#5d6865]">
            <span>付费网店 / 线索</span>
            <Users className="h-4 w-4 text-teal-700" />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="font-mono text-2xl font-bold text-[#0e1413]">{metrics.paidShops}</span>
            <span className="text-xs text-[#6a7673]">/ {metrics.shops} 家</span>
          </div>
          <p className="mt-1.5 text-[11px] text-[#6a7673]">
            转化率 <strong className="font-mono text-[#1b2422]">{fmtPct(metrics.conversionRate)}</strong>
            {" · "}跟进中 {metrics.leadsOpen}
          </p>
        </div>

        <div className="studio-surface rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-[#5d6865]">
            <span>试点营收</span>
            <Coins className="h-4 w-4 text-emerald-700" />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="font-mono text-2xl font-bold text-[#0e1413]">
              {fmtCny(metrics.revenueCny)}
            </span>
            <span className="text-xs text-[#6a7673]">{metrics.paidOrders} 单</span>
          </div>
          <p className="mt-1.5 text-[11px] text-[#6a7673]">
            扣生成成本后单均{" "}
            <strong className="font-mono text-[#1b2422]">
              {fmtCny(metrics.contributionPerOrderCny)}
            </strong>
          </p>
        </div>

        <div className="studio-surface rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-[#5d6865]">
            <span>生成成本（含机翻）</span>
            <Sparkles className="h-4 w-4 text-amber-700" />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="font-mono text-2xl font-bold text-[#0e1413]">
              ¥{metrics.generationCostCny.toFixed(2)}
            </span>
          </div>
          <p className="mt-1.5 text-[11px] text-[#6a7673]">
            单均{" "}
            <strong className="font-mono text-[#1b2422]">
              ¥{metrics.avgGenerationCostCny.toFixed(2)}
            </strong>
          </p>
        </div>

        <div className="studio-surface rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-[#5d6865]">
            <span>人工核对耗时</span>
            <Clock className="h-4 w-4 text-indigo-700" />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="font-mono text-2xl font-bold text-[#0e1413]">
              {metrics.humanMinutes}
            </span>
            <span className="text-xs text-[#6a7673]">分钟</span>
          </div>
          <p className="mt-1.5 text-[11px] text-[#6a7673]">
            单均 <strong className="font-mono text-[#1b2422]">{metrics.avgHumanMinutes}m</strong>
            {" · "}折合 {fmtCny(metrics.humanCostCny)}
          </p>
        </div>

        <div className="studio-surface rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-[#5d6865]">
            <span>复购 & 估算毛利</span>
            <Repeat className="h-4 w-4 text-teal-700" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-bold text-[#0e1413]">
              {fmtPct(metrics.repurchaseRate)}
            </span>
            <span className="text-xs text-[#6a7673]">
              ({metrics.repeatShops}/{metrics.paidShops})
            </span>
          </div>
          <p className="mt-1.5 text-[11px] text-[#6a7673]">
            毛利{" "}
            <strong
              className={cn(
                "font-mono",
                metrics.grossProfitCny >= 0 ? "text-emerald-800" : "text-red-700"
              )}
            >
              {fmtCny(metrics.grossProfitCny)}
            </strong>{" "}
            ({fmtPct(metrics.grossMarginRate)})
          </p>
        </div>
      </div>

      {/* Quick Manual Lead Form */}
      {showCreate && (
        <form
          onSubmit={(e) => void handleCreateOrder(e)}
          className="studio-surface mt-5 rounded-2xl p-5"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#0e1413]">手动录入线索（微信群 / 私信 / 熟人介绍）</h2>
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="text-xs text-[#6a7673] hover:text-[#0e1413] cursor-pointer"
            >
              收起
            </button>
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-5">
            <input
              required
              placeholder="店铺/品牌名 *"
              value={newShopName}
              onChange={(e) => setNewShopName(e.target.value)}
              className="rounded-xl border border-[#d8ddd8] bg-white px-3 py-2 text-xs"
            />
            <select
              value={newContactChannel}
              onChange={(e) => setNewContactChannel(e.target.value as DubbingContactChannel)}
              className="rounded-xl border border-[#d8ddd8] bg-white px-3 py-2 text-xs"
            >
              {DUBBING_CONTACT_CHANNELS.map((c) => (
                <option key={c} value={c}>
                  {DUBBING_CONTACT_LABELS[c]}
                </option>
              ))}
            </select>
            <input
              required
              placeholder="微信号 / 邮箱 *"
              value={newContactValue}
              onChange={(e) => setNewContactValue(e.target.value)}
              className="rounded-xl border border-[#d8ddd8] bg-white px-3 py-2 text-xs"
            />
            <select
              value={newPlatform}
              onChange={(e) => setNewPlatform(e.target.value)}
              className="rounded-xl border border-[#d8ddd8] bg-white px-3 py-2 text-xs"
            >
              {DUBBING_PLATFORMS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
            <input
              placeholder="品类（选填）"
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value)}
              className="rounded-xl border border-[#d8ddd8] bg-white px-3 py-2 text-xs"
            />
          </div>
          <div className="mt-3 flex flex-col gap-3 sm:flex-row">
            <input
              placeholder="中文文案（选填，也可进详情后再贴）"
              value={newScript}
              onChange={(e) => setNewScript(e.target.value)}
              className="flex-1 rounded-xl border border-[#d8ddd8] bg-white px-3 py-2 text-xs"
            />
            <Button type="submit" variant="accent" size="sm" disabled={creating}>
              {creating && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              创建并打开工作台
            </Button>
          </div>
        </form>
      )}

      {/* Main Split: Left Order List | Right Workbench */}
      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        {/* Left: Orders List */}
        <div className="studio-surface rounded-2xl p-4 lg:col-span-5">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#eef1ee]">
            <h2 className="text-sm font-bold text-[#0e1413]">线索与订单（{filteredOrders.length}）</h2>
            <div className="flex gap-1 rounded-lg bg-[#eef1ee] p-0.5 text-[11px]">
              {(
                [
                  ["all", "全部"],
                  ["open", "跟进中"],
                  ["paid", "已付款"],
                  ["lost", "未成交"],
                ] as const
              ).map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setFilter(k)}
                  className={cn(
                    "rounded-md px-2 py-1 font-medium cursor-pointer",
                    filter === k ? "bg-white text-[#0e1413] shadow-2xs" : "text-[#5d6865]"
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <div className="py-12 text-center text-xs text-[#6a7673]">
              <Loader2 className="mx-auto h-5 w-5 animate-spin text-teal-700" />
              <p className="mt-2">正在加载订单...</p>
            </div>
          ) : filteredOrders.length === 0 ? (
            <div className="py-12 text-center text-xs text-[#6a7673]">
              <p>暂无记录。</p>
              <p className="mt-1">分享 /dubbing 落地页，或点击右上角“手动录入线索”。</p>
            </div>
          ) : (
            <ul className="mt-3 max-h-[680px] space-y-2 overflow-y-auto pr-1">
              {filteredOrders.map((o) => {
                const selected = o.id === selectedId;
                return (
                  <li key={o.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedId(o.id)}
                      className={cn(
                        "w-full rounded-xl border p-3 text-left transition-all cursor-pointer",
                        selected
                          ? "border-teal-700 bg-teal-50/50 shadow-2xs"
                          : "border-[#e6eae6] bg-white hover:border-[#cfd5cf]"
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-[#0e1413]">
                            {o.shop_name}
                          </p>
                          <p className="mt-0.5 truncate text-[11px] text-[#5d6865]">
                            {DUBBING_CONTACT_LABELS[o.contact_channel]}：{o.contact_value}
                            {o.platform ? ` · ${o.platform}` : ""}
                          </p>
                        </div>
                        <span
                          className={cn(
                            "shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-medium",
                            STATUS_BADGE_CLASS[o.status]
                          )}
                        >
                          {DUBBING_STATUS_LABELS[o.status]}
                        </span>
                      </div>

                      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] text-[#5d6865]">
                        <span>¥{o.price_cny}</span>
                        <span>成本 ¥{o.effective_generation_cost_cny.toFixed(2)}</span>
                        <span>人工 {o.human_minutes}m</span>
                        {o.repurchased && (
                          <span className="rounded bg-emerald-100 px-1.5 py-0.5 font-sans text-[10px] font-medium text-emerald-900">
                            已复购
                          </span>
                        )}
                        {o.parent_order_id && (
                          <span className="rounded bg-teal-100 px-1.5 py-0.5 font-sans text-[10px] font-medium text-teal-900">
                            复购单
                          </span>
                        )}
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Right: Order Workbench */}
        <div className="studio-surface rounded-2xl p-5 lg:col-span-7">
          {!selectedId ? (
            <div className="flex h-full min-h-[420px] flex-col items-center justify-center text-center text-xs text-[#6a7673]">
              <Volume2 className="h-8 w-8 text-[#b5beb9]" />
              <p className="mt-3 text-sm font-medium text-[#3b4744]">从左侧选择一条线索或订单</p>
              <p className="mt-1 max-w-xs">
                在这里跟进状态、记录生成成本与人工核对时间，并完成英 / 日 / 韩三语配音交付。
              </p>
            </div>
          ) : detailLoading || !detail ? (
            <div className="py-20 text-center text-xs text-[#6a7673]">
              <Loader2 className="mx-auto h-5 w-5 animate-spin text-teal-700" />
              <p className="mt-2">正在加载订单工作台...</p>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Order Header */}
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#eef1ee] pb-4">
                <div>
                  <h2 className="text-lg font-bold text-[#0e1413]">{detail.shop_name}</h2>
                  <p className="mt-0.5 text-xs text-[#5d6865]">
                    {DUBBING_CONTACT_LABELS[detail.contact_channel]}：{detail.contact_value}
                    {detail.contact_name ? `（${detail.contact_name}）` : ""}
                    {detail.platform ? ` · ${detail.platform}` : ""}
                    {detail.product_category ? ` · ${detail.product_category}` : ""}
                  </p>
                  {detail.customer_notes && (
                    <p className="mt-1.5 rounded-lg bg-amber-50/80 px-2.5 py-1 text-[11px] text-amber-950">
                      客户备注：{detail.customer_notes}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button type="button" variant="outline" size="sm" onClick={() => void handleCopyDeliverySummary()}>
                    {copiedSummary ? <Check className="h-3.5 w-3.5 text-emerald-700" /> : <Copy className="h-3.5 w-3.5" />}
                    {copiedSummary ? "已复制交付文案" : "复制交付汇总"}
                  </Button>
                  <Button type="button" variant="outline" size="sm" onClick={() => void handleRepurchase()}>
                    <Repeat className="h-3.5 w-3.5" />
                    记录复购新单
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => void handleDeleteOrder()}
                    title="删除记录"
                  >
                    <Trash2 className="h-4 w-4 text-red-600" />
                  </Button>
                </div>
              </div>

              {/* Funnel + Unit Economics */}
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="block text-[11px] font-medium text-[#5d6865]">订单状态</label>
                  <select
                    value={draftStatus}
                    onChange={(e) => setDraftStatus(e.target.value as DubbingOrderStatus)}
                    className="mt-1 w-full rounded-xl border border-[#d8ddd8] bg-white px-3 py-2 text-xs font-medium text-[#0e1413]"
                  >
                    {DUBBING_ORDER_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {DUBBING_STATUS_LABELS[s]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-[#5d6865]">成交价（元）</label>
                  <input
                    type="number"
                    min={0}
                    step="1"
                    value={draftPrice}
                    onChange={(e) => setDraftPrice(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#d8ddd8] bg-white px-3 py-2 font-mono text-xs text-[#0e1413]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-[#5d6865]">
                    生成成本（自动 ¥{detail.generation_cost_cny.toFixed(4)}）
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    placeholder="留空则用自动统计"
                    value={draftCostOverride}
                    onChange={(e) => setDraftCostOverride(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#d8ddd8] bg-white px-3 py-2 font-mono text-xs text-[#0e1413]"
                  />
                </div>
              </div>

              {/* Human Time + Stopwatch + Repurchase */}
              <div className="rounded-xl border border-[#e3e7e3] bg-[#f8faf8] p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="text-xs font-medium text-[#1b2422]">人工耗时（分钟）</label>
                    <input
                      type="number"
                      min={0}
                      value={draftHumanMinutes}
                      onChange={(e) => setDraftHumanMinutes(e.target.value)}
                      className="w-20 rounded-lg border border-[#d8ddd8] bg-white px-2.5 py-1 font-mono text-xs text-[#0e1413]"
                    />
                    {[5, 15, 30].map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() =>
                          setDraftHumanMinutes(
                            String((Number.parseInt(draftHumanMinutes, 10) || 0) + m)
                          )
                        }
                        className="rounded-lg border border-[#d8ddd8] bg-white px-2 py-1 font-mono text-[11px] text-[#3b4744] hover:bg-[#eef1ee] cursor-pointer"
                      >
                        +{m}m
                      </button>
                    ))}
                    <Button
                      type="button"
                      size="sm"
                      variant={timerStartedAt ? "destructive" : "outline"}
                      onClick={handleToggleStopwatch}
                    >
                      {timerStartedAt ? (
                        <>
                          <Square className="h-3 w-3" />
                          停止并累加 ({Math.floor(timerElapsedSec / 60)}:
                          {String(timerElapsedSec % 60).padStart(2, "0")})
                        </>
                      ) : (
                        <>
                          <Play className="h-3 w-3" />
                          开始计时
                        </>
                      )}
                    </Button>
                  </div>

                  <div className="flex items-center gap-4">
                    <label className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1b2422] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={draftRepurchased}
                        onChange={(e) => setDraftRepurchased(e.target.checked)}
                        className="h-4 w-4 accent-teal-700"
                      />
                      已复购
                    </label>
                    <select
                      value={draftSatisfaction}
                      onChange={(e) => setDraftSatisfaction(e.target.value)}
                      className="rounded-lg border border-[#d8ddd8] bg-white px-2 py-1 text-xs text-[#0e1413]"
                    >
                      <option value="">满意度未评</option>
                      {[5, 4, 3, 2, 1].map((n) => (
                        <option key={n} value={n}>
                          {n} 分
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {draftStatus === "lost" && (
                  <input
                    placeholder="未成交原因（如：嫌贵 / 只需要英文 / 暂时没上新）"
                    value={draftLostReason}
                    onChange={(e) => setDraftLostReason(e.target.value)}
                    className="mt-3 w-full rounded-lg border border-[#d8ddd8] bg-white px-3 py-1.5 text-xs"
                  />
                )}
              </div>

              {/* Chinese source script + notes + Save */}
              <div className="space-y-3">
                <div>
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-[#1b2422]">中文原文案</label>
                    <span className="font-mono text-[11px] text-[#6a7673]">
                      {Array.from(draftScript.trim()).length} 字
                    </span>
                  </div>
                  <textarea
                    rows={3}
                    value={draftScript}
                    onChange={(e) => setDraftScript(e.target.value)}
                    placeholder="粘贴客户发来的中文带货文案..."
                    className="mt-1 w-full rounded-xl border border-[#d8ddd8] bg-white px-3 py-2 text-xs leading-relaxed text-[#0e1413]"
                  />
                </div>

                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <input
                    placeholder="内部跟进备注（如：已加微信、偏好女声、发了第 1 版试听）"
                    value={draftAdminNotes}
                    onChange={(e) => setDraftAdminNotes(e.target.value)}
                    className="flex-1 rounded-xl border border-[#d8ddd8] bg-white px-3 py-2 text-xs text-[#0e1413]"
                  />
                  <Button
                    type="button"
                    variant="default"
                    size="sm"
                    disabled={savingOrder}
                    onClick={() => void handleSaveOrder()}
                  >
                    {savingOrder ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Save className="h-3.5 w-3.5" />
                    )}
                    保存订单与耗时
                  </Button>
                </div>
              </div>

              {/* 3-Language Dubbing Workbench */}
              <div className="border-t border-[#eef1ee] pt-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-[#0e1413]">三语译文核对与配音生成</h3>
                  <div className="flex gap-1.5">
                    {DUBBING_LANGUAGES.map((code) => {
                      const meta = DUBBING_LANGUAGE_META[code];
                      const t = detail.tracks?.find((tr) => tr.language === code);
                      const qaDone = Boolean(t?.translation_ok && t?.pronunciation_ok && t?.audio_url);
                      return (
                        <button
                          key={code}
                          type="button"
                          onClick={() => setActiveLang(code)}
                          className={cn(
                            "inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium cursor-pointer",
                            activeLang === code
                              ? "border-teal-700 bg-teal-50 text-teal-900"
                              : "border-[#d8ddd8] bg-white text-[#55615e]"
                          )}
                        >
                          <span>{meta.flag}</span>
                          <span>{meta.labelZh}</span>
                          {qaDone && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Active Language Editor */}
                <div className="mt-4 space-y-3 rounded-xl border border-[#e3e7e3] bg-white p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#0e1413]">
                      {DUBBING_LANGUAGE_META[activeLang].flag}{" "}
                      {DUBBING_LANGUAGE_META[activeLang].labelZh}译文（人工校对）
                    </span>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={Boolean(trackBusy[activeLang])}
                      onClick={() => void runTrackAction(activeLang, "translate")}
                    >
                      {trackBusy[activeLang] === "translate" ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Languages className="h-3.5 w-3.5" />
                      )}
                      机器初译（再人工改）
                    </Button>
                  </div>

                  <textarea
                    rows={4}
                    value={activeDraft.translatedText}
                    onChange={(e) =>
                      setTrackDrafts((prev) => ({
                        ...prev,
                        [activeLang]: { ...prev[activeLang], translatedText: e.target.value },
                      }))
                    }
                    placeholder={`粘贴或点击「机器初译」生成${DUBBING_LANGUAGE_META[activeLang].labelZh}译文，再按带货口吻修改...`}
                    className="w-full rounded-xl border border-[#d8ddd8] bg-[#fafbfa] px-3 py-2 text-xs leading-relaxed text-[#0e1413]"
                  />

                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-medium text-[#5d6865]">配音音色</label>
                      <select
                        value={activeDraft.voiceId}
                        onChange={(e) =>
                          setTrackDrafts((prev) => ({
                            ...prev,
                            [activeLang]: { ...prev[activeLang], voiceId: e.target.value },
                          }))
                        }
                        className="mt-1 w-full rounded-lg border border-[#d8ddd8] bg-white px-2.5 py-1.5 text-xs"
                      >
                        {DUBBING_VOICE_CHOICES[activeLang].map((v) => (
                          <option key={v.id} value={v.id}>
                            {v.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-medium text-[#5d6865]">
                        语速（{activeDraft.speakingRate.toFixed(2)}x）
                      </label>
                      <input
                        type="range"
                        min={0.8}
                        max={1.3}
                        step={0.05}
                        value={activeDraft.speakingRate}
                        onChange={(e) =>
                          setTrackDrafts((prev) => ({
                            ...prev,
                            [activeLang]: {
                              ...prev[activeLang],
                              speakingRate: Number(e.target.value),
                            },
                          }))
                        }
                        className="mt-2 w-full accent-teal-700"
                      />
                    </div>
                  </div>

                  {/* QA Checkboxes + Reviewer note */}
                  <div className="flex flex-wrap items-center gap-4 pt-1">
                    <label className="inline-flex items-center gap-1.5 text-xs text-[#1b2422] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={activeDraft.translationOk}
                        onChange={(e) =>
                          setTrackDrafts((prev) => ({
                            ...prev,
                            [activeLang]: {
                              ...prev[activeLang],
                              translationOk: e.target.checked,
                            },
                          }))
                        }
                        className="h-4 w-4 accent-teal-700"
                      />
                      译文已人工核对
                    </label>

                    <label className="inline-flex items-center gap-1.5 text-xs text-[#1b2422] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={activeDraft.pronunciationOk}
                        onChange={(e) =>
                          setTrackDrafts((prev) => ({
                            ...prev,
                            [activeLang]: {
                              ...prev[activeLang],
                              pronunciationOk: e.target.checked,
                            },
                          }))
                        }
                        className="h-4 w-4 accent-teal-700"
                      />
                      发音已试听核对
                    </label>
                  </div>

                  <input
                    placeholder="核对备注（如：调整了品牌名拼写/数字停顿）"
                    value={activeDraft.reviewerNote}
                    onChange={(e) =>
                      setTrackDrafts((prev) => ({
                        ...prev,
                        [activeLang]: { ...prev[activeLang], reviewerNote: e.target.value },
                      }))
                    }
                    className="w-full rounded-lg border border-[#d8ddd8] bg-white px-3 py-1.5 text-xs"
                  />

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={Boolean(trackBusy[activeLang])}
                        onClick={() => void saveTrack(activeLang)}
                      >
                        {trackBusy[activeLang] === "saving" ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Save className="h-3.5 w-3.5" />
                        )}
                        保存核对
                      </Button>
                      <Button
                        type="button"
                        variant="accent"
                        size="sm"
                        disabled={Boolean(trackBusy[activeLang])}
                        onClick={() => void runTrackAction(activeLang, "generate")}
                      >
                        {trackBusy[activeLang] === "generate" ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Volume2 className="h-3.5 w-3.5" />
                        )}
                        生成 {DUBBING_LANGUAGE_META[activeLang].labelZh} MP3
                      </Button>
                    </div>

                    {activeTrack && (
                      <span className="font-mono text-[11px] text-[#6a7673]">
                        已生成 {activeTrack.generation_count} 次 · 成本 ¥
                        {activeTrack.cost_cny.toFixed(4)}
                      </span>
                    )}
                  </div>

                  {activeAudioSrc && (
                    <div className="mt-2 flex flex-wrap items-center gap-3 rounded-xl bg-[#f5f7f5] p-3">
                      <audio controls src={activeAudioSrc} className="h-9 flex-1 min-w-[200px]" />
                      <a
                        href={activeAudioSrc}
                        download={`${detail.shop_name}-${activeLang}.mp3`}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#d8ddd8] bg-white px-2.5 py-1.5 text-xs font-medium text-[#1b2422] hover:bg-[#eef1ee]"
                      >
                        <Download className="h-3.5 w-3.5" />
                        下载 MP3
                      </a>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
