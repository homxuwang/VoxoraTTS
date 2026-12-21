"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Coins,
  Headphones,
  Loader2,
  Pause,
  Play,
  Volume2,
  X,
} from "lucide-react";
import {
  DUBBING_BEFORE_AFTER,
  DUBBING_CONTACT_CHANNELS,
  DUBBING_CONTACT_LABELS,
  DUBBING_LANGUAGE_META,
  DUBBING_LANGUAGES,
  DUBBING_PACKAGE_INCLUDES,
  DUBBING_PILOT,
  DUBBING_PLATFORMS,
  DUBBING_SAMPLES,
  DUBBING_VIDEO_DURATIONS,
  type DubbingContactChannel,
  type DubbingLanguage,
} from "@/lib/dubbing/config";
import { useCheckoutTracker } from "@/lib/checkout-tracker";
import { PRICING_PLANS } from "@/lib/plans";
import { useAuth } from "./AuthProvider";
import { trackEvent } from "./GoogleAnalytics";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { cn } from "@/lib/utils";

interface SlotStatus {
  total: number;
  taken: number;
  remaining: number;
}

type PaymentMethod = "manual" | "credits";

export function DubbingPilotClient() {
  const searchParams = useSearchParams();
  const utmSource = searchParams.get("utm_source") ?? "";
  const { user, profile, openAuthModal, refreshProfile } = useAuth();

  const [slots, setSlots] = useState<SlotStatus>({
    total: DUBBING_PILOT.slots,
    taken: 0,
    remaining: DUBBING_PILOT.slots,
  });

  // Sample player state
  const [selectedLangs, setSelectedLangs] = useState<Record<string, DubbingLanguage>>(() =>
    Object.fromEntries(DUBBING_SAMPLES.map((s) => [s.id, "en" as DubbingLanguage]))
  );
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const [audioState, setAudioState] = useState<"idle" | "loading" | "playing" | "error">("idle");
  const [audioError, setAudioError] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Order form state
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("manual");
  const [shopName, setShopName] = useState("");
  const [contactName, setContactName] = useState("");
  const [contactChannel, setContactChannel] = useState<DubbingContactChannel>("wechat");
  const [contactValue, setContactValue] = useState("");
  const [platform, setPlatform] = useState(DUBBING_PLATFORMS[0]);
  const [productCategory, setProductCategory] = useState("");
  const [shopUrl, setShopUrl] = useState("");
  const [targetLanguages, setTargetLanguages] = useState<DubbingLanguage[]>([...DUBBING_LANGUAGES]);
  const [videoDuration, setVideoDuration] = useState<string>(DUBBING_VIDEO_DURATIONS[1]);
  const [sourceScript, setSourceScript] = useState("");
  const [customerNotes, setCustomerNotes] = useState("");
  const [website, setWebsite] = useState(""); // honeypot
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submittedResult, setSubmittedResult] = useState<{
    id: string;
    paidWithCredits: boolean;
  } | null>(null);

  const userCredits = profile?.credits_balance ?? 0;
  const hasEnoughCredits = Boolean(user && userCredits >= DUBBING_PILOT.priceCredits);
  const starterPlan = PRICING_PLANS.credits_500;
  const proPlan = PRICING_PLANS.pro_monthly;
  const starterPacksCovered = Math.floor(starterPlan.credits / DUBBING_PILOT.priceCredits);
  const proPacksCovered = Math.floor(proPlan.credits / DUBBING_PILOT.priceCredits);
  const { track, onHoverStart, onHoverEnd, trackFieldFocus } = useCheckoutTracker(
    "/dubbing",
    Boolean(user)
  );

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
        setAudioError("音频没加载出来，稍后再点一下试试。");
      }
    };

    try {
      trackEvent("dubbing_sample_play", { sample_id: sampleId, lang });
      await audio.play();
    } catch {
      if (audioRef.current === audio) {
        setAudioState("error");
        setAudioError("暂时播放不了，稍后再试。");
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
      setSubmitError("填一下店铺或品牌名。");
      return;
    }
    if (!contactValue.trim()) {
      setSubmitError("留个微信号或邮箱，方便我发音频给你。");
      return;
    }
    track("cta_click", `dubbing_${paymentMethod}`);

    if (paymentMethod === "credits") {
      if (!user) {
        track("auth_gate", "dubbing_credits");
        openAuthModal("login", "/dubbing#apply");
        return;
      }
      if (!hasEnoughCredits) {
        track("credits_insufficient", "dubbing_credits", {
          currentCredits: userCredits,
          requiredCredits: DUBBING_PILOT.priceCredits,
        });
        setSubmitError(
          `当前余额 ${userCredits.toLocaleString()} 积分，还差 ${(DUBBING_PILOT.priceCredits - userCredits).toLocaleString()} 积分，可以先去充值包充值，或者改选“先听样音再付 ¥${DUBBING_PILOT.priceCny}”。`
        );
        return;
      }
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
          customerNotes: [
            videoDuration ? `目标视频时长：${videoDuration}` : "",
            customerNotes.trim(),
          ]
            .filter(Boolean)
            .join("；"),
          paymentMethod,
          utmSource,
          website,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        id?: string;
        paidWithCredits?: boolean;
        error?: string;
        code?: string;
      };
      if (!res.ok) {
        if (data.code === "AUTH_REQUIRED") {
          track("auth_gate", "dubbing_credits");
          openAuthModal("login", "/dubbing#apply");
          return;
        }
        if (data.code === "INSUFFICIENT_CREDITS") {
          track("credits_insufficient", "dubbing_credits");
        } else {
          track("checkout_error", `dubbing_${paymentMethod}`, { status: res.status });
        }
        setSubmitError(data.error || "提交失败，稍后再试。");
        return;
      }
      if (data.paidWithCredits) {
        void refreshProfile();
      }
      track("checkout_success", `dubbing_${paymentMethod}`);
      trackEvent("dubbing_lead_submit", {
        platform,
        payment_method: paymentMethod,
        languages: targetLanguages.join(","),
        has_script: sourceScript.trim().length > 0,
      });
      setSubmittedResult({
        id: data.id ?? "ok",
        paidWithCredits: Boolean(data.paidWithCredits),
      });
    } catch {
      track("checkout_error", `dubbing_${paymentMethod}`, { reason: "network" });
      setSubmitError("网络出了点问题，稍后再试。");
    } finally {
      setSubmitting(false);
    }
  };

  const contactPlaceholder: Record<DubbingContactChannel, string> = {
    wechat: "微信号（最方便，发音频文件快）",
    email: "邮箱，如 ops@yourshop.com",
    phone: "手机号",
    other: "WhatsApp / 钉钉 / 飞书等",
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
      {/* Hero */}
      <section className="voxora-fade-up mx-auto max-w-3xl text-center">
        <div className="inline-flex flex-wrap items-center justify-center gap-2">
          <Badge variant="free" className="border-teal-700/30 bg-teal-50/80 text-teal-900">
            先试做 5 家独立网店
          </Badge>
          <Badge variant="secondary" className="font-mono text-xs">
            还剩 {slots.remaining}/{slots.total} 个名额
          </Badge>
        </div>

        <h1 className="mt-5 text-3xl font-bold tracking-[-0.03em] text-[#0e1413] sm:text-5xl sm:leading-[1.15]">
          发一条中文带货文案，
          <span className="text-teal-800">帮你做成英、日、韩三语配音</span>
        </h1>

        <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-[#55615e] sm:text-base">
          用 VoxoraTTS 合成后，我这边会一条条人工过一遍译文和发音——重点盯品牌名、规格参数、数字读法这些机翻最容易露馅的地方。48 小时内把 3 条 MP3 和三语文字稿打包发你。
        </p>

        <div className="mt-6 inline-flex flex-wrap items-center justify-center gap-x-4 gap-y-1 rounded-2xl border border-[#dfe3de] bg-white/90 px-4 py-2.5 text-xs text-[#2a3331] sm:text-sm">
          <span>
            单买 <strong className="font-mono text-base text-[#0e1413]">¥{DUBBING_PILOT.priceCny}</strong> / 套
          </span>
          <span className="text-[#cfd5cf]">|</span>
          <span>
            站内积分 <strong className="font-mono text-base text-teal-800">{DUBBING_PILOT.priceCredits.toLocaleString()}</strong> 积分 / 套
          </span>
          <span className="text-xs text-[#6a7673]">
            （买 {starterPlan.priceDisplay} 充值包够做 {starterPacksCovered} 套）
          </span>
        </div>

        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          <Button asChild size="lg" variant="accent">
            <a href="#apply" onClick={() => track("cta_click", "hero_apply")}>
              提交文案 / 预约试听
              <ArrowRight className="h-4 w-4" />
            </a>
          </Button>
          <Button asChild size="lg" variant="outline">
            <a href="#samples" onClick={() => track("cta_click", "hero_samples")}>
              <Headphones className="h-4 w-4" />
              先听做好的成品
            </a>
          </Button>
        </div>
      </section>

      {/* Listening Samples */}
      <section id="samples" data-track-section="samples" className="mt-16 scroll-mt-20">
        <div className="flex flex-col gap-1.5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-2xl font-bold tracking-[-0.025em] text-[#0e1413]">
              先听几个做好的成品
            </h2>
            <p className="mt-1 text-xs text-[#5d6865]">
              拿 3 个常见的跨境品类试做了一遍，点下面切换英 / 日 / 韩直接听。
            </p>
          </div>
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
                      改了什么：{track.reviewNote}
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
                        加载中...
                      </>
                    ) : isPlaying ? (
                      <>
                        <Pause className="h-4 w-4" />
                        暂停（{DUBBING_LANGUAGE_META[lang].labelZh}）
                      </>
                    ) : (
                      <>
                        <Play className="h-4 w-4" />
                        听 {DUBBING_LANGUAGE_META[lang].flag} {DUBBING_LANGUAGE_META[lang].labelZh}版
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

      {/* Why pay vs DIY: Before / After Comparison */}
      <section data-track-section="before_after" className="mt-16">
        <div className="max-w-2xl">
          <h2 className="text-2xl font-bold tracking-[-0.025em] text-[#0e1413]">
            我自己丢进翻译软件 + 生成不也一样吗？
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-[#55615e]">
            英语自己多少还能听出个大概，但日语和韩语读错汉字、翻反意思、或者念得太长剪不进视频，不懂这门语言根本听不出来。下面这 3 个都是卖家自己做最常踩的坑：
          </p>
        </div>

        <div className="mt-6 space-y-3.5">
          {DUBBING_BEFORE_AFTER.map((row) => {
            const meta = DUBBING_LANGUAGE_META[row.lang];
            return (
              <div
                key={row.lang}
                className="studio-surface overflow-hidden rounded-2xl p-4 sm:p-5"
              >
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#5d6865]">
                  <span className="font-semibold text-[#0e1413]">
                    {meta.flag} {meta.labelZh}对比
                  </span>
                  <span className="text-[#cfd5cf]">·</span>
                  <span>中文原文：「{row.zhSnippet}」</span>
                </div>

                <div className="mt-3 grid gap-3 md:grid-cols-2">
                  {/* Before: raw MT */}
                  <div className="rounded-xl border border-red-200/70 bg-red-50/45 p-3.5">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-red-800">
                      <X className="h-3.5 w-3.5 shrink-0" />
                      直接机翻生成
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#3b2f2f]">{row.rawMt}</p>
                    <p className="mt-2 border-t border-red-200/60 pt-2 text-[11px] text-red-800/90">
                      问题：{row.rawProblem}
                    </p>
                  </div>

                  {/* After: human reviewed */}
                  <div className="rounded-xl border border-teal-700/25 bg-teal-50/50 p-3.5">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-teal-900">
                      <Check className="h-3.5 w-3.5 shrink-0" />
                      人工改写 + 听发音校对后
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#142624]">{row.reviewed}</p>
                    <p className="mt-2 border-t border-teal-700/15 pt-2 text-[11px] text-teal-900/90">
                      改进：{row.reviewedWhy}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-5 grid gap-3.5 sm:grid-cols-3">
          {[
            {
              title: "不懂日韩语也能放心发",
              desc: "自己生成日/韩配音，读错汉字或量词根本听不出来。我这边一条条听完把关，有毛病免费重调。",
            },
            {
              title: "按你的视频秒数卡时长",
              desc: "同一段中文翻成日语经常多出 30%–50% 时长。下单时告诉我视频几秒，我会压句长和语速，拖进剪映直接对得上。",
            },
            {
              title: "不用自己反复试音色",
              desc: "品牌名、型号、UPF50+、USB-C 这些最容易读破音的地方提前处理好，省掉一两个小时试错。",
            },
          ].map((item) => (
            <div key={item.title} className="studio-surface rounded-2xl p-4">
              <h3 className="text-sm font-bold text-[#0e1413]">{item.title}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-[#5d6865]">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Pricing (Direct vs Credits/Plans) + How it works */}
      <section data-track-section="pricing_card" className="mt-16 grid gap-6 lg:grid-cols-12">
        {/* Pricing card */}
        <div className="studio-console-pro flex flex-col justify-between rounded-2xl p-6 text-white lg:col-span-6">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-teal-200">怎么收费</span>
              <span className="font-mono text-xs text-white/70">
                剩 {slots.remaining}/{slots.total} 家
              </span>
            </div>

            {/* Two payment options side by side */}
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div
                onMouseEnter={() => onHoverStart("dubbing_manual")}
                onMouseLeave={() => onHoverEnd("dubbing_manual")}
                className="rounded-xl border border-white/15 bg-white/5 p-3.5"
              >
                <p className="text-xs text-white/70">直接按套付</p>
                <div className="mt-1.5 flex items-baseline gap-1">
                  <span className="font-mono text-3xl font-bold">¥{DUBBING_PILOT.priceCny}</span>
                  <span className="text-xs text-white/70">/ 套</span>
                </div>
                <p className="mt-1.5 text-[11px] leading-relaxed text-white/70">
                  先加微信发你一段试听，觉得行再转账，不用先办会员。
                </p>
              </div>

              <div
                onMouseEnter={() => onHoverStart("dubbing_credits")}
                onMouseLeave={() => onHoverEnd("dubbing_credits")}
                className="rounded-xl border border-teal-400/35 bg-teal-500/10 p-3.5"
              >
                <div className="flex items-center justify-between">
                  <p className="text-xs text-teal-200">用站内积分抵扣</p>
                  <span className="rounded bg-teal-400/20 px-1.5 py-0.5 text-[10px] text-teal-200">
                    更划算
                  </span>
                </div>
                <div className="mt-1.5 flex items-baseline gap-1">
                  <span className="font-mono text-3xl font-bold">
                    {DUBBING_PILOT.priceCredits.toLocaleString()}
                  </span>
                  <span className="text-xs text-white/70">积分 / 套</span>
                </div>
                <p className="mt-1.5 text-[11px] leading-relaxed text-white/80">
                  买 {starterPlan.priceDisplay} 充值包（{starterPlan.credits.toLocaleString()} 积分）能做{" "}
                  <strong className="text-white">{starterPacksCovered} 套</strong>（折合 ~¥9/套）；{proPlan.priceDisplay}/月套餐能做{" "}
                  <strong className="text-white">{proPacksCovered} 套</strong>。
                </p>
              </div>
            </div>

            <ul className="mt-5 space-y-2 text-xs text-white/90 sm:text-sm">
              {DUBBING_PACKAGE_INCLUDES.map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-teal-300" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-white/10 pt-4">
            <Link
              href="/pricing"
              onClick={() => track("cta_click", "dubbing_to_pricing")}
              className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/20"
            >
              <Coins className="h-3.5 w-3.5 text-teal-300" />
              去看看充值包与月付套餐
            </Link>
            {user && (
              <span className="font-mono text-xs text-white/75">
                当前余额：{userCredits.toLocaleString()} 积分
              </span>
            )}
          </div>
        </div>

        {/* Simple workflow */}
        <div className="studio-surface flex flex-col justify-between rounded-2xl p-6 lg:col-span-6">
          <div>
            <h2 className="text-xl font-bold text-[#0e1413]">大概怎么合作</h2>
            <p className="mt-1 text-xs text-[#5d6865]">
              不搞复杂后台，微信直接对接，省得来回填表。
            </p>

            <ol className="mt-5 space-y-4">
              {[
                {
                  n: "1",
                  title: "下面留个微信，顺手把中文文案贴进来",
                  desc: "文案还没写完也没事，先留联系方式，加了微信再发也行。",
                },
                {
                  n: "2",
                  title: "确认男声女声和品牌词读法",
                  desc: `选按套付的话，我先做一段样音发你听，觉得自然再付 ¥${DUBBING_PILOT.priceCny}；用积分下单的直接排单开工。`,
                },
                {
                  n: "3",
                  title: "48 小时内把 3 条 MP3 + 译文稿发你",
                  desc: "拿回去剪进视频就行，有哪个词听着别扭或者语速想微调，免费帮你改 1 次。",
                },
              ].map((s) => (
                <li key={s.n} className="flex gap-3.5">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#0e1b1a] font-mono text-xs font-bold text-teal-300">
                    {s.n}
                  </span>
                  <div>
                    <h3 className="text-sm font-semibold text-[#0e1413]">{s.title}</h3>
                    <p className="mt-1 text-xs leading-relaxed text-[#5d6865]">{s.desc}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>

          <div className="mt-6 rounded-xl border border-[#e3e7e3] bg-[#f6f8f6] px-4 py-3 text-xs leading-relaxed text-[#495552]">
            说句实在的：平时如果只是自己配单语种，直接用站内工具生成就行；这个小服务主要是给想省事的卖家——把翻译、挑声音、听发音错漏这些琐事打包掉，一条视频花几十块钱省一两个小时。
          </div>
        </div>
      </section>

      {/* Application / Direct Order Form */}
      <section id="apply" data-track-section="apply_form" className="mt-16 scroll-mt-20">
        <div className="studio-surface mx-auto max-w-3xl rounded-2xl p-6 sm:p-8">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-2xl font-bold tracking-[-0.025em] text-[#0e1413]">
                留个联系方式，或者直接用积分下单
              </h2>
              <p className="mt-1 text-xs text-[#5d6865]">
                每天都会看，一般当天就能加你微信。
              </p>
            </div>
            <Volume2 className="hidden h-7 w-7 shrink-0 text-teal-700 sm:block" />
          </div>

          {submittedResult ? (
            <div className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50/90 p-6 text-center">
              <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-700" />
              <h3 className="mt-3 text-lg font-bold text-emerald-950">
                {submittedResult.paidWithCredits
                  ? `已扣 ${DUBBING_PILOT.priceCredits.toLocaleString()} 积分，订单已排单`
                  : "收到了，我尽快联系你"}
              </h3>
              <p className="mt-1.5 text-sm text-emerald-900">
                我会通过你留的
                <strong className="mx-1 font-semibold">
                  {DUBBING_CONTACT_LABELS[contactChannel]}（{contactValue}）
                </strong>
                联系你{submittedResult.paidWithCredits ? "，确认声音风格后 48 小时内发成品。" : "，先确认声音风格和试听。"}
              </p>
              <p className="mt-3 font-mono text-[11px] text-emerald-800/80">
                单号：{submittedResult.id.slice(0, 8)}
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-5"
                onClick={() => {
                  setSubmittedResult(null);
                  setSourceScript("");
                  setCustomerNotes("");
                }}
              >
                再发一条文案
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

              {/* Payment method toggle */}
              <div>
                <label className="block text-xs font-medium text-[#1b2422]">付款方式</label>
                <div className="mt-2 grid gap-2.5 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => {
                      setPaymentMethod("manual");
                      setSubmitError(null);
                      track("payment_toggle", "manual");
                    }}
                    className={cn(
                      "rounded-xl border p-3.5 text-left transition-all cursor-pointer",
                      paymentMethod === "manual"
                        ? "border-teal-700 bg-teal-50/70"
                        : "border-[#d8ddd8] bg-white hover:border-[#bfc7c1]"
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold text-[#0e1413]">
                        先听样音，满意再转 ¥{DUBBING_PILOT.priceCny}
                      </span>
                      {paymentMethod === "manual" && <Check className="h-4 w-4 text-teal-700" />}
                    </div>
                    <p className="mt-1 text-[11px] text-[#5d6865]">
                      不用先登录，也不用先付钱，加微信沟通好再转账。
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setPaymentMethod("credits");
                      setSubmitError(null);
                      track("payment_toggle", "credits");
                      if (user && !hasEnoughCredits) {
                        track("credits_insufficient", "dubbing_credits", {
                          currentCredits: userCredits,
                        });
                      }
                    }}
                    className={cn(
                      "rounded-xl border p-3.5 text-left transition-all cursor-pointer",
                      paymentMethod === "credits"
                        ? "border-teal-700 bg-teal-50/70"
                        : "border-[#d8ddd8] bg-white hover:border-[#bfc7c1]"
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold text-[#0e1413]">
                        扣 {DUBBING_PILOT.priceCredits.toLocaleString()} 站内积分直接下单
                      </span>
                      {paymentMethod === "credits" && <Check className="h-4 w-4 text-teal-700" />}
                    </div>
                    <p className="mt-1 text-[11px] text-[#5d6865]">
                      {!user
                        ? `需登录账号；买 ${starterPlan.priceDisplay} 充值包（${starterPlan.credits.toLocaleString()} 积分）可做 ${starterPacksCovered} 套。`
                        : hasEnoughCredits
                          ? `当前余额 ${userCredits.toLocaleString()} 积分，提交即扣并直接排单。`
                          : `当前余额 ${userCredits.toLocaleString()} 积分（需 ${DUBBING_PILOT.priceCredits.toLocaleString()} 积分）。`}
                    </p>
                  </button>
                </div>

                {paymentMethod === "credits" && (!user || !hasEnoughCredits) && (
                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50/80 px-3.5 py-2.5 text-xs text-amber-950">
                    <span>
                      {!user
                        ? "你还没登录账号，登录后才能查看并使用站内积分。"
                        : `还差 ${(DUBBING_PILOT.priceCredits - userCredits).toLocaleString()} 积分，买一个 ${starterPlan.priceDisplay} 的 Starter 充值包（${starterPlan.credits.toLocaleString()} 积分）就够做 ${starterPacksCovered} 套。`}
                    </span>
                    {!user ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          track("auth_gate", "dubbing_credits_banner");
                          openAuthModal("login", "/dubbing#apply");
                        }}
                      >
                        登录账号
                      </Button>
                    ) : (
                      <Button asChild size="sm" variant="accent">
                        <Link
                          href="/pricing"
                          onClick={() => track("cta_click", "dubbing_topup_from_insufficient")}
                        >
                          去充值积分
                        </Link>
                      </Button>
                    )}
                  </div>
                )}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-[#1b2422]">
                    店铺 / 品牌名 <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={120}
                    value={shopName}
                    onFocus={() => trackFieldFocus("店铺名")}
                    onChange={(e) => setShopName(e.target.value)}
                    placeholder="比如：LumiHome 独立站"
                    className="mt-1.5 w-full rounded-xl border border-[#d8ddd8] bg-white px-3.5 py-2.5 text-sm text-[#0e1413] outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#1b2422]">在哪个平台卖</label>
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
                    怎么联系你 <span className="text-red-600">*</span>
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
                    onFocus={() => trackFieldFocus("联系方式")}
                    onChange={(e) => setContactValue(e.target.value)}
                    placeholder={contactPlaceholder[contactChannel]}
                    className="mt-1.5 w-full rounded-xl border border-[#d8ddd8] bg-white px-3.5 py-2.5 text-sm text-[#0e1413] outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-medium text-[#1b2422]">怎么称呼（选填）</label>
                  <input
                    type="text"
                    maxLength={60}
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    placeholder="如：陈哥 / 小林"
                    className="mt-1.5 w-full rounded-xl border border-[#d8ddd8] bg-white px-3.5 py-2.5 text-sm text-[#0e1413] outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1b2422]">卖什么品类（选填）</label>
                  <input
                    type="text"
                    maxLength={60}
                    value={productCategory}
                    onChange={(e) => setProductCategory(e.target.value)}
                    placeholder="家居 / 3C / 宠物..."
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

              {/* Target languages & Video duration */}
              <div className="grid gap-4 sm:grid-cols-12">
                <div className="sm:col-span-7">
                  <label className="block text-xs font-medium text-[#1b2422]">
                    需要哪几种语言（三语全选和单选同价）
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

                <div className="sm:col-span-5">
                  <label className="block text-xs font-medium text-[#1b2422]">
                    视频大概多少秒（方便帮你控语速）
                  </label>
                  <select
                    value={videoDuration}
                    onChange={(e) => setVideoDuration(e.target.value)}
                    className="mt-2 w-full rounded-xl border border-[#d8ddd8] bg-white px-3.5 py-2 text-sm text-[#0e1413] outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
                  >
                    {DUBBING_VIDEO_DURATIONS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Chinese script */}
              <div>
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-medium text-[#1b2422]">
                    中文文案（选填，加微信再发也行）
                  </label>
                  <span
                    className={cn(
                      "font-mono text-[11px]",
                      scriptCharCount > DUBBING_PILOT.maxScriptChars
                        ? "font-semibold text-amber-700"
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
                  onFocus={() => trackFieldFocus("中文文案")}
                  onChange={(e) => setSourceScript(e.target.value)}
                  placeholder="把 30–60 秒的中文口播文案粘这里..."
                  className="mt-1.5 w-full rounded-xl border border-[#d8ddd8] bg-white px-3.5 py-2.5 text-sm leading-relaxed text-[#0e1413] outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#1b2422]">
                  其他要求（选填）
                </label>
                <input
                  type="text"
                  maxLength={1000}
                  value={customerNotes}
                  onChange={(e) => setCustomerNotes(e.target.value)}
                  placeholder="比如：想要轻快一点的女声；品牌名不要翻译直接读英文"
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
                disabled={submitting || (paymentMethod === "credits" && Boolean(user) && !hasEnoughCredits)}
                className="w-full"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    正在提交...
                  </>
                ) : paymentMethod === "credits" ? (
                  <>
                    {user
                      ? `扣除 ${DUBBING_PILOT.priceCredits.toLocaleString()} 积分并下单`
                      : "登录后用积分下单"}
                    <ArrowRight className="h-4 w-4" />
                  </>
                ) : (
                  <>
                    提交预约（先试听，满意再付 ¥{DUBBING_PILOT.priceCny}）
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
