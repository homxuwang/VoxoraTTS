"use client";

import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Globe2,
  Headphones,
  Loader2,
  Pause,
  Play,
  ShieldCheck,
  Sparkles,
  Volume2,
} from "lucide-react";
import {
  DUBBING_CONTACT_CHANNELS,
  DUBBING_CONTACT_LABELS,
  DUBBING_LANGUAGE_META,
  DUBBING_LANGUAGES,
  DUBBING_PACKAGE_INCLUDES,
  DUBBING_PILOT,
  DUBBING_PLATFORMS,
  DUBBING_SAMPLES,
  type DubbingContactChannel,
  type DubbingLanguage,
} from "@/lib/dubbing/config";
import { trackEvent } from "./GoogleAnalytics";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { cn } from "@/lib/utils";

interface SlotStatus {
  total: number;
  taken: number;
  remaining: number;
}

export function DubbingPilotClient() {
  const searchParams = useSearchParams();
  const utmSource = searchParams.get("utm_source") ?? "";

  // Live slot counter
  const [slots, setSlots] = useState<SlotStatus>({
    total: DUBBING_PILOT.slots,
    taken: 0,
    remaining: DUBBING_PILOT.slots,
  });

  // Sample player state: per-card selected language + single shared audio element
  const [selectedLangs, setSelectedLangs] = useState<Record<string, DubbingLanguage>>(() =>
    Object.fromEntries(DUBBING_SAMPLES.map((s) => [s.id, "en" as DubbingLanguage]))
  );
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const [audioState, setAudioState] = useState<"idle" | "loading" | "playing" | "error">("idle");
  const [audioError, setAudioError] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Lead form state
  const [shopName, setShopName] = useState("");
  const [contactName, setContactName] = useState("");
  const [contactChannel, setContactChannel] = useState<DubbingContactChannel>("wechat");
  const [contactValue, setContactValue] = useState("");
  const [platform, setPlatform] = useState(DUBBING_PLATFORMS[0]);
  const [productCategory, setProductCategory] = useState("");
  const [shopUrl, setShopUrl] = useState("");
  const [targetLanguages, setTargetLanguages] = useState<DubbingLanguage[]>([...DUBBING_LANGUAGES]);
  const [sourceScript, setSourceScript] = useState("");
  const [customerNotes, setCustomerNotes] = useState("");
  const [website, setWebsite] = useState(""); // honeypot
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submittedId, setSubmittedId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/dubbing/slots")
      .then((r) => (r.ok ? r.json() : null))
      .then((data: SlotStatus | null) => {
        if (!cancelled && data && typeof data.remaining === "number") {
          setSlots(data);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  const stopAudio = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    setActiveKey(null);
    setAudioState("idle");
    setAudioError(null);
  };

  const handleTogglePlay = async (sampleId: string, lang: DubbingLanguage) => {
    const key = `${sampleId}:${lang}`;
    if (activeKey === key && (audioState === "playing" || audioState === "loading")) {
      stopAudio();
      return;
    }

    if (audioRef.current) {
      audioRef.current.pause();
    }

    setActiveKey(key);
    setAudioState("loading");
    setAudioError(null);

    const url = `/api/dubbing/samples/${sampleId}/${lang}`;
    const audio = new Audio(url);
    audioRef.current = audio;

    audio.onplaying = () => {
      if (audioRef.current === audio) setAudioState("playing");
    };
    audio.onended = () => {
      if (audioRef.current === audio) {
        setActiveKey(null);
        setAudioState("idle");
      }
    };
    audio.onerror = () => {
      if (audioRef.current === audio) {
        setAudioState("error");
        setAudioError("试听音频加载失败，请稍后重试。");
      }
    };

    try {
      trackEvent("dubbing_sample_play", { sample_id: sampleId, lang });
      await audio.play();
    } catch {
      if (audioRef.current === audio) {
        setAudioState("error");
        setAudioError("试听音频暂时不可用，请稍后重试。");
      }
    }
  };

  const toggleTargetLang = (lang: DubbingLanguage) => {
    setTargetLanguages((prev) => {
      if (prev.includes(lang)) {
        return prev.length > 1 ? prev.filter((l) => l !== lang) : prev;
      }
      return [...prev, lang];
    });
  };

  const scriptCharCount = Array.from(sourceScript.trim()).length;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    if (!shopName.trim()) {
      setSubmitError("请填写您的店铺或品牌名称。");
      return;
    }
    if (!contactValue.trim()) {
      setSubmitError("请填写联系方式（推荐微信号），方便我们发试听片段。");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/dubbing/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          shopName: shopName.trim(),
          contactName: contactName.trim(),
          contactChannel,
          contactValue: contactValue.trim(),
          platform,
          productCategory: productCategory.trim(),
          shopUrl: shopUrl.trim(),
          targetLanguages,
          sourceScript: sourceScript.trim(),
          customerNotes: customerNotes.trim(),
          utmSource,
          website,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { id?: string; error?: string };
      if (!res.ok) {
        setSubmitError(data.error || "提交失败，请稍后重试。");
        return;
      }
      trackEvent("dubbing_lead_submit", {
        platform,
        languages: targetLanguages.join(","),
        has_script: sourceScript.trim().length > 0,
      });
      setSubmittedId(data.id ?? "ok");
    } catch {
      setSubmitError("网络异常，请稍后重试。");
    } finally {
      setSubmitting(false);
    }
  };

  const contactPlaceholder: Record<DubbingContactChannel, string> = {
    wechat: "微信号（推荐，方便直接发试听音频）",
    email: "工作邮箱，如 ops@yourshop.com",
    phone: "手机号",
    other: "WhatsApp / 钉钉 / 飞书等联系方式",
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
      {/* Hero */}
      <section className="voxora-fade-up mx-auto max-w-3xl text-center">
        <div className="inline-flex flex-wrap items-center justify-center gap-2">
          <Badge variant="free" className="border-teal-700/30 bg-teal-50/80 text-teal-900">
            <Sparkles className="mr-1 h-3 w-3" />
            两周限量试点 · 仅收 {slots.total} 家独立网店
          </Badge>
          <Badge variant="secondary" className="font-mono text-xs">
            当前剩余 {slots.remaining}/{slots.total} 席
          </Badge>
        </div>

        <h1 className="mt-5 text-3xl font-bold tracking-[-0.03em] text-[#0e1413] sm:text-5xl sm:leading-[1.12]">
          一条中文带货文案，
          <span className="text-teal-800">48 小时交付英 / 日 / 韩</span>
          三语配音包
        </h1>

        <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-[#55615e] sm:text-base">
          面向跨境电商短视频与独立站商品页。由 VoxoraTTS 语音引擎生成，并由
          <strong className="font-semibold text-[#0e1413]">人工逐句核对译文与发音</strong>
          （品牌名、型号、数字、口语化表达），拿去就能直接剪进 TikTok / Reels / Shorts。
        </p>

        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          <Button asChild size="lg" variant="accent">
            <a href="#apply">
              ¥{DUBBING_PILOT.priceCny}/套 预约试用
              <ArrowRight className="h-4 w-4" />
            </a>
          </Button>
          <Button asChild size="lg" variant="outline">
            <a href="#samples">
              <Headphones className="h-4 w-4" />
              先听真实三语示例
            </a>
          </Button>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-[#5d6865]">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-teal-700" />
            先试听确认风格，再付款
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5 text-teal-700" />
            {DUBBING_PILOT.deliveryHours} 小时交付 + {DUBBING_PILOT.freeRevisions} 次免费修改
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Globe2 className="h-3.5 w-3.5 text-teal-700" />
            附带三语字幕译文稿
          </span>
        </div>
      </section>

      {/* Real Listening Samples */}
      <section id="samples" className="mt-16 scroll-mt-20">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-teal-800">
              REAL SAMPLES · 真实试听
            </p>
            <h2 className="mt-1 text-2xl font-bold tracking-[-0.025em] text-[#0e1413]">
              3 个常见跨境品类，点击切换英 / 日 / 韩试听
            </h2>
          </div>
          <p className="text-xs text-[#6a7673]">
            以下全部使用 VoxoraTTS 真实合成，译文经人工本地化润色。
          </p>
        </div>

        <div className="mt-6 grid gap-5 lg:grid-cols-3">
          {DUBBING_SAMPLES.map((sample) => {
            const lang = selectedLangs[sample.id] ?? "en";
            const track = sample.tracks[lang];
            const key = `${sample.id}:${lang}`;
            const isActive = activeKey === key;
            const isPlaying = isActive && audioState === "playing";
            const isLoading = isActive && audioState === "loading";
            const isError = isActive && audioState === "error";

            return (
              <article
                key={sample.id}
                className="studio-surface flex flex-col justify-between rounded-2xl p-5"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xl" aria-hidden>
                        {sample.emoji}
                      </span>
                      <h3 className="text-base font-bold text-[#0e1413]">{sample.product}</h3>
                    </div>
                    <Badge variant="secondary" className="text-[11px]">
                      {sample.category}
                    </Badge>
                  </div>

                  {/* Original Chinese */}
                  <div className="mt-3.5 rounded-xl bg-[#f5f7f5] p-3">
                    <p className="text-[11px] font-medium text-[#6a7673]">中文原文</p>
                    <p className="mt-1 text-xs leading-relaxed text-[#2a3331]">{sample.zh}</p>
                  </div>

                  {/* Language switcher */}
                  <div className="mt-4 grid grid-cols-3 gap-1.5 rounded-xl bg-[#eef1ee] p-1">
                    {DUBBING_LANGUAGES.map((code) => {
                      const meta = DUBBING_LANGUAGE_META[code];
                      const selected = lang === code;
                      return (
                        <button
                          key={code}
                          type="button"
                          onClick={() => {
                            if (activeKey?.startsWith(`${sample.id}:`)) {
                              stopAudio();
                            }
                            setSelectedLangs((prev) => ({ ...prev, [sample.id]: code }));
                          }}
                          className={cn(
                            "rounded-lg px-2 py-1.5 text-xs font-medium transition-all cursor-pointer",
                            selected
                              ? "bg-white text-[#0e1413] shadow-xs"
                              : "text-[#55615e] hover:text-[#0e1413]"
                          )}
                        >
                          {meta.flag} {meta.labelZh}
                        </button>
                      );
                    })}
                  </div>

                  {/* Translated text */}
                  <div className="mt-3 rounded-xl border border-[#e3e7e3] bg-white p-3">
                    <p className="text-xs leading-relaxed text-[#1b2422]">{track.text}</p>
                    <p className="mt-2 border-t border-[#eef1ee] pt-2 text-[11px] text-teal-800">
                      人工核对：{track.reviewNote}
                    </p>
                  </div>
                </div>

                {/* Play button */}
                <div className="mt-4">
                  <Button
                    type="button"
                    variant={isPlaying ? "accent" : "default"}
                    className="w-full"
                    onClick={() => void handleTogglePlay(sample.id, lang)}
                  >
                    {isLoading ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        正在加载试听...
                      </>
                    ) : isPlaying ? (
                      <>
                        <Pause className="h-4 w-4" />
                        暂停播放（{DUBBING_LANGUAGE_META[lang].labelZh}）
                      </>
                    ) : (
                      <>
                        <Play className="h-4 w-4" />
                        试听 {DUBBING_LANGUAGE_META[lang].flag} {DUBBING_LANGUAGE_META[lang].labelZh}配音
                      </>
                    )}
                  </Button>
                  {isError && audioError && (
                    <p className="mt-2 text-center text-[11px] text-red-600">{audioError}</p>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Offer + How it works */}
      <section className="mt-16 grid gap-6 lg:grid-cols-12">
        {/* Price card */}
        <div className="studio-console-pro flex flex-col justify-between rounded-2xl p-6 text-white lg:col-span-5">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="rounded-full bg-teal-500/20 px-2.5 py-1 text-[11px] font-medium text-teal-200">
                两周试点特惠价
              </span>
              <span className="font-mono text-xs text-white/70">
                剩余 {slots.remaining}/{slots.total} 家
              </span>
            </div>

            <div className="mt-5 flex items-baseline gap-2">
              <span className="font-mono text-4xl font-bold tracking-tight">
                ¥{DUBBING_PILOT.priceCny}
              </span>
              <span className="text-sm text-white/70">/ 套（英 + 日 + 韩三语）</span>
            </div>

            <p className="mt-2 text-xs leading-relaxed text-white/75">
              无订阅绑定、无隐藏费用。觉得好用再复购下一条视频。
            </p>

            <ul className="mt-6 space-y-2.5 text-sm text-white/90">
              {DUBBING_PACKAGE_INCLUDES.map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-teal-300" />
                  <span className="text-xs leading-relaxed sm:text-sm">{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-6 border-t border-white/10 pt-4 text-xs text-white/65">
            注：本次为人工精校试点，重点打磨效果而非批量跑量，因此每家网店首单均可享受人工逐句核对。
          </div>
        </div>

        {/* 3-step workflow */}
        <div className="studio-surface flex flex-col justify-between rounded-2xl p-6 lg:col-span-7">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-teal-800">
              WORKFLOW · 交付流程
            </p>
            <h2 className="mt-1 text-xl font-bold text-[#0e1413]">
              3 步拿到可直接剪辑的三语配音
            </h2>

            <ol className="mt-6 space-y-5">
              {[
                {
                  step: "01",
                  title: "提交中文文案与联系方式（1 分钟）",
                  desc: "填下方表单，贴入 1 条 300 字以内的中文带货文案（也可以先留微信，沟通后再发文案）。",
                },
                {
                  step: "02",
                  title: "人工确认口吻并试听片段（当天响应）",
                  desc: "我们在微信/邮件与您确认目标站点、男声/女声偏好和品牌词读法，发送 1 段试听样音确认满意后再付款 ¥99。",
                },
                {
                  step: "03",
                  title: "48 小时交付完整三语配音包",
                  desc: "交付英/日/韩 3 条高清晰 MP3 + 核对好的三语译文稿；如有发音或措辞调整，包含 1 次免费修改。",
                },
              ].map((s) => (
                <li key={s.step} className="flex gap-4">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#0e1b1a] font-mono text-xs font-bold text-teal-300">
                    {s.step}
                  </span>
                  <div>
                    <h3 className="text-sm font-semibold text-[#0e1413]">{s.title}</h3>
                    <p className="mt-1 text-xs leading-relaxed text-[#5d6865]">{s.desc}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>

          <div className="mt-6 rounded-xl border border-amber-200/80 bg-amber-50/70 px-4 py-3 text-xs text-amber-950">
            <strong className="font-semibold">为什么不是全自动一键生成？</strong>
            {" "}直接机翻 + TTS 经常把品牌名、规格参数（如 UPF50+、USB-C、4L）和带货口吻读得生硬。我们用 VoxoraTTS 提速，再用人工把关最后 20% 的转化细节。
          </div>
        </div>
      </section>

      {/* Application Form */}
      <section id="apply" className="mt-16 scroll-mt-20">
        <div className="studio-surface mx-auto max-w-3xl rounded-2xl p-6 sm:p-8">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-teal-800">
                APPLY · 预约 ¥{DUBBING_PILOT.priceCny} 试听与下单
              </p>
              <h2 className="mt-1 text-2xl font-bold tracking-[-0.025em] text-[#0e1413]">
                锁定首批独立网店试用名额
              </h2>
              <p className="mt-1.5 text-xs text-[#5d6865]">
                提交后无需立即付款，我们会在 24 小时内联系您确认需求并发试听。
              </p>
            </div>
            <Volume2 className="hidden h-7 w-7 shrink-0 text-teal-700 sm:block" />
          </div>

          {submittedId ? (
            <div className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50/90 p-6 text-center">
              <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-700" />
              <h3 className="mt-3 text-lg font-bold text-emerald-950">预约已收到</h3>
              <p className="mt-1.5 text-sm text-emerald-900">
                我们会尽快通过您留下的
                <strong className="mx-1 font-semibold">
                  {DUBBING_CONTACT_LABELS[contactChannel]}（{contactValue}）
                </strong>
                联系您，确认配音风格并提供试听。
              </p>
              <p className="mt-3 font-mono text-[11px] text-emerald-800/80">
                单号：{submittedId.slice(0, 8)}
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-5"
                onClick={() => {
                  setSubmittedId(null);
                  setSourceScript("");
                  setCustomerNotes("");
                }}
              >
                再提交一条文案
              </Button>
            </div>
          ) : (
            <form onSubmit={(e) => void handleSubmit(e)} className="mt-6 space-y-5">
              {/* Honeypot */}
              <input
                type="text"
                name="website"
                tabIndex={-1}
                autoComplete="off"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                className="hidden"
                aria-hidden="true"
              />

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-[#1b2422]">
                    店铺 / 品牌名称 <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={120}
                    value={shopName}
                    onChange={(e) => setShopName(e.target.value)}
                    placeholder="例如：LumiHome 独立站"
                    className="mt-1.5 w-full rounded-xl border border-[#d8ddd8] bg-white px-3.5 py-2.5 text-sm text-[#0e1413] outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#1b2422]">
                    主要销售平台
                  </label>
                  <select
                    value={platform}
                    onChange={(e) => setPlatform(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-[#d8ddd8] bg-white px-3.5 py-2.5 text-sm text-[#0e1413] outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
                  >
                    {DUBBING_PLATFORMS.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-medium text-[#1b2422]">
                    联系方式类型 <span className="text-red-600">*</span>
                  </label>
                  <select
                    value={contactChannel}
                    onChange={(e) => setContactChannel(e.target.value as DubbingContactChannel)}
                    className="mt-1.5 w-full rounded-xl border border-[#d8ddd8] bg-white px-3.5 py-2.5 text-sm text-[#0e1413] outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
                  >
                    {DUBBING_CONTACT_CHANNELS.map((c) => (
                      <option key={c} value={c}>
                        {DUBBING_CONTACT_LABELS[c]}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#1b2422]">
                    联系账号 <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={120}
                    value={contactValue}
                    onChange={(e) => setContactValue(e.target.value)}
                    placeholder={contactPlaceholder[contactChannel]}
                    className="mt-1.5 w-full rounded-xl border border-[#d8ddd8] bg-white px-3.5 py-2.5 text-sm text-[#0e1413] outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-medium text-[#1b2422]">称呼（选填）</label>
                  <input
                    type="text"
                    maxLength={60}
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    placeholder="如：陈经理"
                    className="mt-1.5 w-full rounded-xl border border-[#d8ddd8] bg-white px-3.5 py-2.5 text-sm text-[#0e1413] outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1b2422]">主营品类（选填）</label>
                  <input
                    type="text"
                    maxLength={60}
                    value={productCategory}
                    onChange={(e) => setProductCategory(e.target.value)}
                    placeholder="如：家居 / 3C / 美妆"
                    className="mt-1.5 w-full rounded-xl border border-[#d8ddd8] bg-white px-3.5 py-2.5 text-sm text-[#0e1413] outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1b2422]">店铺链接（选填）</label>
                  <input
                    type="text"
                    maxLength={300}
                    value={shopUrl}
                    onChange={(e) => setShopUrl(e.target.value)}
                    placeholder="https://..."
                    className="mt-1.5 w-full rounded-xl border border-[#d8ddd8] bg-white px-3.5 py-2.5 text-sm text-[#0e1413] outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
                  />
                </div>
              </div>

              {/* Target languages */}
              <div>
                <label className="block text-xs font-medium text-[#1b2422]">
                  需要的配音语种（默认全含，¥{DUBBING_PILOT.priceCny} 打包）
                </label>
                <div className="mt-2 flex flex-wrap gap-2">
                  {DUBBING_LANGUAGES.map((code) => {
                    const meta = DUBBING_LANGUAGE_META[code];
                    const checked = targetLanguages.includes(code);
                    return (
                      <button
                        key={code}
                        type="button"
                        onClick={() => toggleTargetLang(code)}
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-medium transition-all cursor-pointer",
                          checked
                            ? "border-teal-700 bg-teal-50 text-teal-900"
                            : "border-[#d8ddd8] bg-white text-[#5d6865] hover:border-[#bfc7c1]"
                        )}
                      >
                        <span>{meta.flag}</span>
                        <span>{meta.labelZh}</span>
                        {checked && <Check className="h-3.5 w-3.5 text-teal-700" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Chinese script */}
              <div>
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-medium text-[#1b2422]">
                    中文短视频文案（选填，也可微信沟通后再发）
                  </label>
                  <span
                    className={cn(
                      "font-mono text-[11px]",
                      scriptCharCount > DUBBING_PILOT.maxScriptChars
                        ? "text-amber-700 font-semibold"
                        : "text-[#6a7673]"
                    )}
                  >
                    {scriptCharCount} / {DUBBING_PILOT.maxScriptChars} 字
                  </span>
                </div>
                <textarea
                  rows={4}
                  maxLength={DUBBING_PILOT.maxScriptChars * 2}
                  value={sourceScript}
                  onChange={(e) => setSourceScript(e.target.value)}
                  placeholder="粘贴您的 30–60 秒中文带货口播文案，有需要特别注意的品牌名或型号读法也可以写在下面备注里..."
                  className="mt-1.5 w-full rounded-xl border border-[#d8ddd8] bg-white px-3.5 py-2.5 text-sm leading-relaxed text-[#0e1413] outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#1b2422]">
                  音色偏好 / 品牌词读法备注（选填）
                </label>
                <input
                  type="text"
                  maxLength={1000}
                  value={customerNotes}
                  onChange={(e) => setCustomerNotes(e.target.value)}
                  placeholder="例如：偏活泼女声；品牌名 Voxora 读作 沃克索拉"
                  className="mt-1.5 w-full rounded-xl border border-[#d8ddd8] bg-white px-3.5 py-2.5 text-sm text-[#0e1413] outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
                />
              </div>

              {submitError && (
                <div
                  role="alert"
                  className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-800"
                >
                  {submitError}
                </div>
              )}

              <Button
                type="submit"
                variant="accent"
                size="lg"
                disabled={submitting}
                className="w-full"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    正在提交...
                  </>
                ) : (
                  <>
                    提交预约（试价 ¥{DUBBING_PILOT.priceCny}/套 · 确认满意再付款）
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </Button>
            </form>
          )}
        </div>
      </section>
    </div>
  );
}
