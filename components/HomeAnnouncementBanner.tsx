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
import type { UILocale } from "@/lib/i18n";
import { useLanguage } from "./LanguageProvider";

interface AnnouncementItem {
  id: string;
  icon: "supertonic" | "free" | "perk";
  badge: Record<UILocale, string>;
  text: Record<UILocale, string>;
  ctaLabel: Record<UILocale, string>;
  selectVoiceId?: Record<UILocale, string>;
  href?: Record<UILocale, string>;
  secondaryLabel?: Record<UILocale, string>;
  secondaryHref?: Record<UILocale, string>;
}

const ANNOUNCEMENTS: readonly AnnouncementItem[] = [
  {
    id: "supertonic-3-launch",
    icon: "supertonic",
    badge: {
      zh: "重磅上新",
      en: "NEW MODEL",
      ko: "신규 출시",
      ja: "新モデル",
      es: "NUEVO",
      fr: "NOUVEAU",
      de: "NEU",
    },
    text: {
      zh: "浏览器本地多语种模型 Supertonic 3 正式上线！支持韩/日/英等 31 语种 · 单次 3,000 字 · 44.1 kHz WAV 永久免费",
      en: "Supertonic 3 Browser-Local TTS is live! 31 languages (Korean, Japanese, English & more) · 3,000 chars · 44.1 kHz WAV 100% Free",
      ko: "브라우저 로컬 31개 언어 Supertonic 3 정식 출시! 한국어 포함 3,000자 · 44.1 kHz WAV 평생 무료",
      ja: "ブラウザローカル31言語対応 Supertonic 3 公開！日本語・韓国語・英語など最大3,000文字・44.1 kHz WAV 永久無料",
      es: "¡Ya disponible Supertonic 3 local en navegador! 31 idiomas · 3.000 caracteres · WAV 44,1 kHz 100% gratis",
      fr: "Supertonic 3 local dans le navigateur est en ligne ! 31 langues · 3 000 caractères · WAV 44,1 kHz 100 % gratuit",
      de: "Supertonic 3 Browser-Lokal-TTS ist live! 31 Sprachen · 3.000 Zeichen · 44,1 kHz WAV 100 % kostenlos",
    },
    ctaLabel: {
      zh: "立即试用",
      en: "Try Now",
      ko: "바로 체험",
      ja: "今すぐ試す",
      es: "Probar ahora",
      fr: "Essayer",
      de: "Jetzt testen",
    },
    selectVoiceId: {
      zh: "st3_f1_ko",
      en: "st3_f1_ko",
      ko: "st3_f1_ko",
      ja: "st3_f2_ja",
      es: "st3_f3_multi",
      fr: "st3_f3_multi",
      de: "st3_f3_multi",
    },
    secondaryLabel: {
      zh: "模型详情",
      en: "Learn more",
      ko: "한국어 가이드",
      ja: "詳細を見る",
      es: "Más info",
      fr: "En savoir plus",
      de: "Mehr erfahren",
    },
    secondaryHref: {
      zh: "/models/supertonic-3",
      en: "/en/models/supertonic-3",
      ko: "/ko/blog/supertonic-3-browser-local-korean-tts-guide",
      ja: "/en/models/supertonic-3",
      es: "/en/models/supertonic-3",
      fr: "/en/models/supertonic-3",
      de: "/en/models/supertonic-3",
    },
  },
  {
    id: "chirp3-korean-free",
    icon: "free",
    badge: {
      zh: "注册免费",
      en: "FREE WITH SIGNUP",
      ko: "가입 후 무료",
      ja: "登録で無料",
      es: "GRATIS",
      fr: "GRATUIT",
      de: "KOSTENLOS",
    },
    text: {
      zh: "Google Chirp 3: HD（38+ 全球音色）与 14 款首尔韩语音色免费注册即享 0 积分使用（本地离线模型免登录可用）",
      en: "Google Chirp 3: HD (38+ global voices) & 14 Korean voices — 0 credits with a free account (local offline models need no signup)",
      ko: "Google Chirp 3: HD · WaveNet 포함 한국어 14종 & 글로벌 110+ 음성 무료 가입 후 0크레딧 사용 (로컬 모델은 가입 불필요)",
      ja: "Google Chirp 3: HD（世界38種以上）と日本語7種・韓国語14種が無料登録で0クレジット利用可能（ローカルモデルは登録不要）",
      es: "Google Chirp 3: HD (38+ voces globales) y 110+ voces gratis con cuenta gratuita (modelos locales sin registro)",
      fr: "Google Chirp 3: HD (38+ voix mondiales) et 110+ voix gratuits avec un compte gratuit (modèles locaux sans inscription)",
      de: "Google Chirp 3: HD (38+ Stimmen) & 110+ Stimmen kostenlos mit Gratis-Konto (lokale Modelle ohne Anmeldung)",
    },
    ctaLabel: {
      zh: "免费切换体验",
      en: "Try Free Voice",
      ko: "한국어 체험",
      ja: "無料で試す",
      es: "Probar gratis",
      fr: "Tester gratuitement",
      de: "Gratis testen",
    },
    selectVoiceId: {
      zh: "cmn-CN-Chirp3-HD-Aoede",
      en: "en-US-Chirp3-HD-Aoede",
      ko: "ko-KR-Chirp3-HD-Kore",
      ja: "ja-JP-Chirp3-HD-Aoede",
      es: "es-ES-Chirp3-HD-Aoede",
      fr: "fr-FR-Chirp3-HD-Aoede",
      de: "de-DE-Chirp3-HD-Kore",
    },
    secondaryLabel: {
      zh: "浏览全部模型",
      en: "All Models",
      ko: "한국어 14종 비교",
      ja: "モデル一覧",
      es: "Ver modelos",
      fr: "Tous les modèles",
      de: "Alle Modelle",
    },
    secondaryHref: {
      zh: "/models",
      en: "/en/models",
      ko: "/en/voices/korean-tts",
      ja: "/en/voices/japanese-tts",
      es: "/en/voices/european-tts",
      fr: "/en/voices/european-tts",
      de: "/en/voices/european-tts",
    },
  },
  {
    id: "kokoro-and-signup-credits",
    icon: "perk",
    badge: {
      zh: "新客福利",
      en: "FREE PERK",
      ko: "가입 혜택",
      ja: "登録特典",
      es: "VENTAJA",
      fr: "BONUS",
      de: "BONUS",
    },
    text: {
      zh: "开源 Kokoro-82M 本地离线 3,000 字免费用；注册即赠 100 积分，畅享小米 MiMo-V2.5 文字捏声与 BreezeBlue v2 情感标签",
      en: "Open-source Kokoro-82M runs offline up to 3,000 chars free — plus 100 free signup credits for Xiaomi MiMo-V2.5 & BreezeBlue v2",
      ko: "오픈소스 Kokoro-82M 오프라인 3,000자 무료 + 무료 가입 시 MiMo-V2.5 · BreezeBlue v2 체험용 100크레딧 증정",
      ja: "オープンソース Kokoro-82M 最大3,000文字オフライン無料＋登録で MiMo-V2.5 / BreezeBlue v2 用100クレジット進呈",
      es: "Kokoro-82M offline gratis hasta 3.000 caracteres + 100 créditos gratis al registrarte para MiMo-V2.5 y BreezeBlue v2",
      fr: "Kokoro-82M hors ligne gratuit (3 000 car.) + 100 crédits offerts à l'inscription pour MiMo-V2.5 et BreezeBlue v2",
      de: "Open-Source Kokoro-82M offline bis 3.000 Zeichen gratis + 100 Gratis-Credits bei Anmeldung für MiMo-V2.5 & BreezeBlue v2",
    },
    ctaLabel: {
      zh: "试听 Kokoro 本地",
      en: "Try Kokoro Local",
      ko: "Kokoro 체험",
      ja: "Kokoro を試す",
      es: "Probar Kokoro",
      fr: "Tester Kokoro",
      de: "Kokoro testen",
    },
    selectVoiceId: {
      zh: "am_michael",
      en: "am_michael",
      ko: "am_michael",
      ja: "am_michael",
      es: "am_michael",
      fr: "am_michael",
      de: "am_michael",
    },
    secondaryLabel: {
      zh: "查看收费模型",
      en: "Explore Pro Models",
      ko: "모델 비교",
      ja: "Pro モデルを見る",
      es: "Modelos Pro",
      fr: "Modèles Pro",
      de: "Pro-Modelle",
    },
    secondaryHref: {
      zh: "/models/xiaomi-mimo-v2-5-tts",
      en: "/en/models/xiaomi-mimo-v2-5-tts",
      ko: "/en/models",
      ja: "/en/models",
      es: "/en/models",
      fr: "/en/models",
      de: "/en/models",
    },
  },
];

const DISMISS_STORAGE_KEY = "voxora_home_promo_dismissed_v1";
const ROTATE_INTERVAL_MS = 6500;

export function HomeAnnouncementBanner() {
  const { uiLocale } = useLanguage();
  const langKey: UILocale = uiLocale;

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
            <span>{current.badge[langKey]}</span>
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
            aria-label="Dismiss announcement"
            className="inline-flex h-6 w-6 items-center justify-center rounded-md text-white/55 transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
