"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Gift,
  Sparkles,
  X,
} from "lucide-react";
import { useLanguage } from "./LanguageProvider";

interface AnnouncementItem {
  id: string;
  icon: "supertonic" | "free" | "perk";
  badge: { zh: string; en: string; ko: string };
  text: { zh: string; en: string; ko: string };
  ctaLabel: { zh: string; en: string; ko: string };
  /** Optional voiceId to switch directly inside the Home Studio without reload */
  selectVoiceId?: { zh: string; en: string; ko: string };
  /** Secondary or fallback link */
  href?: { zh: string; en: string; ko: string };
  secondaryLabel?: { zh: string; en: string; ko: string };
  secondaryHref?: { zh: string; en: string; ko: string };
}

const ANNOUNCEMENTS: readonly AnnouncementItem[] = [
  {
    id: "supertonic-3-launch",
    icon: "supertonic",
    badge: {
      zh: "重磅上新",
      en: "NEW MODEL",
      ko: "신규 출시",
    },
    text: {
      zh: "浏览器本地多语种模型 Supertonic 3 正式上线！支持韩/日/英等 31 语种 · 单次 3,000 字 · 44.1 kHz WAV 永久免费",
      en: "Supertonic 3 Browser-Local TTS is live! 31 languages (Korean, Japanese, English & more) · 3,000 chars · 44.1 kHz WAV 100% Free",
      ko: "브라우저 로컬 31개 언어 Supertonic 3 정식 출시! 한국어 포함 3,000자 · 44.1 kHz WAV 평생 무료",
    },
    ctaLabel: {
      zh: "立即试用",
      en: "Try Now",
      ko: "바로 체험",
    },
    selectVoiceId: {
      zh: "st3_f1_ko",
      en: "st3_f1_ko",
      ko: "st3_f1_ko",
    },
    secondaryLabel: {
      zh: "模型详情",
      en: "Learn more",
      ko: "한국어 가이드",
    },
    secondaryHref: {
      zh: "/models/supertonic-3",
      en: "/en/models/supertonic-3",
      ko: "/ko/blog/supertonic-3-browser-local-korean-tts-guide",
    },
  },
  {
    id: "chirp3-korean-free",
    icon: "free",
    badge: {
      zh: "限时免登免费",
      en: "FREE FOREVER",
      ko: "무료 사용",
    },
    text: {
      zh: "Google Chirp 3: HD（38+ 全球音色）与 14 款首尔韩语音色 0 积分免费使用，免注册即时下载 MP3 / WAV",
      en: "Google Chirp 3: HD (38+ global voices) & 14 Korean voices — 0 credits, no signup needed, instant MP3/WAV download",
      ko: "Google Chirp 3: HD · WaveNet 포함 한국어 14종 & 글로벌 110+ 음성 회원가입 없이 0크레딧 무료!",
    },
    ctaLabel: {
      zh: "免费切换体验",
      en: "Try Free Voice",
      ko: "한국어 14종 보기",
    },
    selectVoiceId: {
      zh: "cmn-CN-Chirp3-HD-Aoede",
      en: "en-US-Chirp3-HD-Aoede",
      ko: "ko-KR-Chirp3-HD-Kore",
    },
    secondaryLabel: {
      zh: "浏览全部模型",
      en: "All Models",
      ko: "한국어 비교",
    },
    secondaryHref: {
      zh: "/models",
      en: "/en/models",
      ko: "/en/voices/korean-tts",
    },
  },
  {
    id: "kokoro-and-signup-credits",
    icon: "perk",
    badge: {
      zh: "新客福利",
      en: "FREE PERK",
      ko: "가입 혜택",
    },
    text: {
      zh: "开源 Kokoro-82M 本地离线 3,000 字免费用；注册即赠 100 积分，畅享小米 MiMo-V2.5 文字捏声与 BreezeBlue v2 情感标签",
      en: "Open-source Kokoro-82M runs offline up to 3,000 chars free — plus 100 free signup credits for Xiaomi MiMo-V2.5 & BreezeBlue v2",
      ko: "오픈소스 Kokoro-82M 오프라인 3,000자 무료 + 무료 가입 시 MiMo-V2.5 · BreezeBlue v2 체험용 100크레딧 증정",
    },
    ctaLabel: {
      zh: "试听 Kokoro 本地",
      en: "Try Kokoro Local",
      ko: "Kokoro 체험",
    },
    selectVoiceId: {
      zh: "am_michael",
      en: "am_michael",
      ko: "am_michael",
    },
    secondaryLabel: {
      zh: "查看收费模型",
      en: "Explore Pro Models",
      ko: "모델 비교",
    },
    secondaryHref: {
      zh: "/models/xiaomi-mimo-v2-5-tts",
      en: "/en/models/xiaomi-mimo-v2-5-tts",
      ko: "/en/models",
    },
  },
];

const DISMISS_STORAGE_KEY = "voxora_home_promo_dismissed_v1";
const ROTATE_INTERVAL_MS = 6500;

export function HomeAnnouncementBanner() {
  const { locale, uiLocale } = useLanguage();
  const langKey: "zh" | "en" | "ko" =
    uiLocale === "ko" ? "ko" : locale === "zh" ? "zh" : "en";

  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    try {
      if (window.sessionStorage.getItem(DISMISS_STORAGE_KEY) === "1") {
        setDismissed(true);
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  useEffect(() => {
    if (dismissed || paused || ANNOUNCEMENTS.length <= 1) return;
    const timer = setInterval(() => {
      setIndex((prev) => (prev + 1) % ANNOUNCEMENTS.length);
    }, ROTATE_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [dismissed, paused]);

  if (dismissed) return null;

  const current = ANNOUNCEMENTS[index] ?? ANNOUNCEMENTS[0];
  const voiceToSelect = current.selectVoiceId?.[langKey];
  const secondaryHref = current.secondaryHref?.[langKey];

  const handleSelectVoice = () => {
    if (!voiceToSelect || typeof window === "undefined") return;
    window.dispatchEvent(
      new CustomEvent("voxora:select-voice", {
        detail: { voiceId: voiceToSelect },
      })
    );
    const editorEl = document.getElementById("tts-script-textarea");
    if (editorEl) {
      editorEl.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  };

  const handleDismiss = () => {
    setDismissed(true);
    try {
      window.sessionStorage.setItem(DISMISS_STORAGE_KEY, "1");
    } catch {
      // Ignore storage errors
    }
  };

  return (
    <div
      role="region"
      aria-label={
        langKey === "zh"
          ? "最新上线模型与免费活动公告"
          : langKey === "ko"
            ? "신규 모델 및 무료 이용 안내"
            : "Latest model launches and free perks"
      }
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className="relative border-b border-teal-400/20 bg-gradient-to-r from-[#0a1716] via-[#102826] to-[#0a1716] text-white"
    >
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6 lg:px-8">
        {/* Left: Prev control on md+ */}
        <button
          type="button"
          onClick={() =>
            setIndex(
              (prev) => (prev - 1 + ANNOUNCEMENTS.length) % ANNOUNCEMENTS.length
            )
          }
          aria-label="Previous announcement"
          className="hidden h-6 w-6 shrink-0 items-center justify-center rounded-md text-white/50 transition-colors hover:bg-white/10 hover:text-white md:inline-flex cursor-pointer"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
        </button>

        {/* Center: Badge + Announcement Message + Action CTAs */}
        <div className="flex min-w-0 flex-1 flex-wrap items-center justify-center gap-x-2.5 gap-y-1.5 text-center sm:text-left">
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-teal-300/35 bg-teal-400/15 px-2.5 py-0.5 font-mono text-[10.5px] font-semibold tracking-wide text-teal-200">
            {current.icon === "supertonic" ? (
              <Cpu className="h-3 w-3 text-teal-300" />
            ) : current.icon === "perk" ? (
              <Gift className="h-3 w-3 text-amber-300" />
            ) : (
              <Sparkles className="h-3 w-3 text-teal-300" />
            )}
            {current.badge[langKey]}
          </span>

          <p className="text-xs font-medium leading-snug text-white/92 sm:text-[12.5px]">
            {current.text[langKey]}
          </p>

          <div className="flex shrink-0 items-center gap-2">
            {voiceToSelect ? (
              <button
                type="button"
                onClick={handleSelectVoice}
                className="inline-flex items-center gap-1 rounded-full bg-teal-400 px-2.5 py-0.5 text-[11px] font-semibold text-[#061514] transition-colors hover:bg-teal-300 cursor-pointer"
              >
                <span>{current.ctaLabel[langKey]}</span>
                <ArrowRight className="h-3 w-3" />
              </button>
            ) : current.href ? (
              <Link
                href={current.href[langKey]}
                className="inline-flex items-center gap-1 rounded-full bg-teal-400 px-2.5 py-0.5 text-[11px] font-semibold text-[#061514] transition-colors hover:bg-teal-300"
              >
                <span>{current.ctaLabel[langKey]}</span>
                <ArrowRight className="h-3 w-3" />
              </Link>
            ) : null}

            {secondaryHref && current.secondaryLabel && (
              <Link
                href={secondaryHref}
                className="hidden text-[11px] font-medium text-teal-200/90 underline decoration-teal-300/40 underline-offset-2 transition-colors hover:text-white sm:inline"
              >
                {current.secondaryLabel[langKey]}
              </Link>
            )}
          </div>
        </div>

        {/* Right: Next + Dots + Dismiss */}
        <div className="flex shrink-0 items-center gap-1.5">
          <div className="hidden items-center gap-1 lg:flex">
            {ANNOUNCEMENTS.map((item, i) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setIndex(i)}
                aria-label={`Show announcement ${i + 1}`}
                className={`h-1.5 rounded-full transition-all cursor-pointer ${
                  i === index
                    ? "w-4 bg-teal-300"
                    : "w-1.5 bg-white/30 hover:bg-white/55"
                }`}
              />
            ))}
          </div>

          <button
            type="button"
            onClick={() =>
              setIndex((prev) => (prev + 1) % ANNOUNCEMENTS.length)
            }
            aria-label="Next announcement"
            className="hidden h-6 w-6 items-center justify-center rounded-md text-white/50 transition-colors hover:bg-white/10 hover:text-white md:inline-flex cursor-pointer"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={handleDismiss}
            aria-label={
              langKey === "zh"
                ? "关闭公告"
                : langKey === "ko"
                  ? "공지 닫기"
                  : "Dismiss announcement"
            }
            className="inline-flex h-6 w-6 items-center justify-center rounded-md text-white/55 transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
