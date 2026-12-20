"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  Check,
  Coins,
  Cpu,
  Eraser,
  Gift,
  Languages,
  Loader2,
  MessageSquareHeart,
  Play,
  Search,
  SlidersHorizontal,
  Sparkles,
  Square,
  Wand2,
  X,
} from "lucide-react";
import {
  estimateProviderCost,
  getMaxCharsForVoice,
  isFreeProvider,
} from "@/lib/tts/billing";
import {
  getKokoroStatus,
  subscribeKokoroStatus,
  synthesizeWithBrowserKokoro,
  type KokoroEngineStatus,
} from "@/lib/tts/browser-kokoro";
import {
  getSupertonicStatus,
  subscribeSupertonicStatus,
  synthesizeWithBrowserSupertonic,
  type SupertonicEngineStatus,
} from "@/lib/tts/browser-supertonic";
import {
  detectTextLanguage,
  findStyleMatchedVoice,
} from "@/lib/tts/lang-detect";
import type {
  FreeTierChannel,
  VoiceLanguageGroup,
  VoiceOption,
} from "@/lib/tts/types";
import {
  AUDIO_TAG_PRESETS_EN,
  AUDIO_TAG_PRESETS_ZH,
  getVoiceFreeChannel,
  PUBLIC_STATIC_VOICES,
  stripInlineAudioTags,
} from "@/lib/tts/voices";
import type { TTSProviderName } from "@/types/database";
import {
  extractErrorMessageAndStack,
  reportClientError,
} from "@/lib/client-error-reporter";
import { cn } from "@/lib/utils";
import { AcousticWaveCanvas } from "./AcousticWaveCanvas";
import { AudioPlayer } from "./AudioPlayer";
import { useAuth } from "./AuthProvider";
import { trackEvent } from "./GoogleAnalytics";
import { useLanguage } from "./LanguageProvider";
import { TurnstileWidget } from "./TurnstileWidget";
import {
  UsabilityFeedbackModal,
  type FeedbackContextInfo,
} from "./UsabilityFeedbackModal";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { Slider } from "./ui/slider";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./ui/tabs";

interface GeneratedTrack {
  jobId: string;
  audioUrl: string;
  provider: TTSProviderName;
  voiceId: string;
  voiceName: string;
  charCount: number;
  billableUnits: number;
  creditsCharged: number;
  cacheHit: boolean;
}

type StudioTab = "free" | "mimo" | "breeze";
type LangFilter = "all" | VoiceLanguageGroup;
type GenderFilter = "all" | "Female" | "Male";

const DEFAULT_VOICE_BY_UI_LOCALE: Record<string, string> = {
  zh: "cmn-CN-Chirp3-HD-Aoede",
  en: "en-US-Chirp3-HD-Aoede",
  ja: "ja-JP-Chirp3-HD-Aoede",
  ko: "ko-KR-Chirp3-HD-Kore",
  es: "es-ES-Chirp3-HD-Aoede",
  fr: "fr-FR-Chirp3-HD-Aoede",
  de: "de-DE-Chirp3-HD-Kore",
};

const ALL_BUILTIN_SAMPLE_TEXTS = new Set(
  PUBLIC_STATIC_VOICES.map((v) => v.sampleText.trim())
);

export function StudioWorkspace() {
  const { user, profile, openAuthModal, updateCreditsBalance } = useAuth();
  const { locale, uiLocale, t } = useLanguage();
  const isZh = locale === "zh";
  const isStaticPreview = process.env.NEXT_PUBLIC_STATIC_PREVIEW === "true";

  const [allVoices, setAllVoices] = useState<VoiceOption[]>(PUBLIC_STATIC_VOICES);
  const [activeTab, setActiveTab] = useState<StudioTab>("free");
  const [freeChannel, setFreeChannel] = useState<FreeTierChannel>("basic");
  const initialDefaultVoice =
    PUBLIC_STATIC_VOICES.find(
      (v) => v.id === DEFAULT_VOICE_BY_UI_LOCALE[uiLocale]
    ) ??
    PUBLIC_STATIC_VOICES.find(
      (v) => v.provider === "google" && getVoiceFreeChannel(v) === "basic"
    ) ??
    PUBLIC_STATIC_VOICES[0];
  const [selectedVoice, setSelectedVoice] =
    useState<VoiceOption>(initialDefaultVoice);
  const [languageFilter, setLanguageFilter] = useState<LangFilter>("all");
  const [genderFilter, setGenderFilter] = useState<GenderFilter>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");

  const [text, setText] = useState<string>(initialDefaultVoice.sampleText);
  const [speakingRate, setSpeakingRate] = useState<number>(1.0);
  const [instructions, setInstructions] = useState<string>("");
  const prevUiLocaleRef = useRef<string>(uiLocale);
  const hasExplicitVoiceSelectionRef = useRef<boolean>(false);

  const [turnstileToken, setTurnstileToken] = useState<string>("");
  const [turnstileResetKey, setTurnstileResetKey] = useState<number>(0);

  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [rateLimitPrompt, setRateLimitPrompt] = useState<boolean>(false);
  const [generatedTrack, setGeneratedTrack] = useState<GeneratedTrack | null>(
    null
  );

  const [previewingVoiceId, setPreviewingVoiceId] = useState<string | null>(
    null
  );
  const [previewLoadingVoiceId, setPreviewLoadingVoiceId] = useState<
    string | null
  >(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);
  const previewAbortRef = useRef<AbortController | null>(null);
  const previewRequestIdRef = useRef<number>(0);
  const previewBlobCacheRef = useRef<Map<string, string>>(new Map());
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const [freeQuota, setFreeQuota] = useState<{
    month?: string;
    resetsAt?: string;
    allFreeExhausted: boolean;
    groups: {
      chirp3_hd: { exhausted: boolean; percentUsed: number };
      neural2: { exhausted: boolean; percentUsed: number };
      wavenet_standard: { exhausted: boolean; percentUsed: number };
    };
  } | null>(null);

  const refreshFreeQuota = useCallback(() => {
    if (isStaticPreview) return;
    fetch("/api/quota/free")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && data.groups) {
          setFreeQuota(data);
        }
      })
      .catch(() => {});
  }, [isStaticPreview]);

  // Apply deep-link params (#voice=<id>&tab=<free|mimo|breeze> or legacy ?voice=<id>) from SEO landing pages
  useEffect(() => {
    if (typeof window === "undefined") return;

    const applyDeepLink = () => {
      const hashRaw = window.location.hash.replace(/^#/, "");
      const hashParams = new URLSearchParams(hashRaw);
      const searchParams = new URLSearchParams(window.location.search);
      const voiceParam = (
        hashParams.get("voice") ||
        searchParams.get("voice") ||
        ""
      ).trim();
      const tabParam = (
        hashParams.get("tab") ||
        searchParams.get("tab") ||
        ""
      ).trim();

      if (voiceParam) {
        const matched = PUBLIC_STATIC_VOICES.find((v) => v.id === voiceParam);
        if (matched) {
          hasExplicitVoiceSelectionRef.current = true;
          setSelectedVoice(matched);
          setText(matched.sampleText);
          if (matched.provider === "mimo") {
            setActiveTab("mimo");
          } else if (matched.provider === "breeze") {
            setActiveTab("breeze");
          } else {
            setActiveTab("free");
            const ch = getVoiceFreeChannel(matched);
            if (ch) setFreeChannel(ch);
          }
          return;
        }
      }

      if (tabParam === "mimo" || tabParam === "breeze" || tabParam === "free") {
        setActiveTab(tabParam);
        const fallback = PUBLIC_STATIC_VOICES.find((v) =>
          tabParam === "mimo"
            ? v.provider === "mimo"
            : tabParam === "breeze"
            ? v.provider === "breeze"
            : v.provider === "google" && getVoiceFreeChannel(v) === "basic"
        );
        if (fallback) {
          setSelectedVoice(fallback);
          setText(fallback.sampleText);
        }
      }
    };

    applyDeepLink();
    window.addEventListener("hashchange", applyDeepLink);
    return () => {
      window.removeEventListener("hashchange", applyDeepLink);
    };
  }, []);

  // When user switches UI language (zh/en/ko/ja/es/fr/de), update untouched default
  // sample text & voice so the script box immediately matches the chosen language.
  useEffect(() => {
    if (prevUiLocaleRef.current === uiLocale) return;
    prevUiLocaleRef.current = uiLocale;

    if (hasExplicitVoiceSelectionRef.current) return;
    const targetVoiceId = DEFAULT_VOICE_BY_UI_LOCALE[uiLocale];
    if (!targetVoiceId) return;
    const matched = PUBLIC_STATIC_VOICES.find((v) => v.id === targetVoiceId);
    if (!matched) return;

    setText((prevText) => {
      const trimmed = prevText.trim();
      if (trimmed === "" || ALL_BUILTIN_SAMPLE_TEXTS.has(trimmed)) {
        setSelectedVoice(matched);
        setActiveTab("free");
        setFreeChannel("basic");
        return matched.sampleText;
      }
      return prevText;
    });
  }, [uiLocale]);

  // Listen to HomeAnnouncementBanner CTA voice switches without page reload
  useEffect(() => {
    if (typeof window === "undefined") return;
    const handleSelectVoiceEvent = (event: Event) => {
      const detail = (event as CustomEvent<{ voiceId?: string }>).detail;
      const targetId = detail?.voiceId?.trim();
      if (!targetId) return;
      const matched = PUBLIC_STATIC_VOICES.find((v) => v.id === targetId);
      if (!matched) return;
      hasExplicitVoiceSelectionRef.current = true;
      setSelectedVoice(matched);
      setText(matched.sampleText);
      if (matched.provider === "mimo") {
        setActiveTab("mimo");
      } else if (matched.provider === "breeze") {
        setActiveTab("breeze");
      } else {
        setActiveTab("free");
        const ch = getVoiceFreeChannel(matched);
        if (ch) setFreeChannel(ch);
      }
    };

    const handleSwitchLocalFree = () => {
      const lang = (document.documentElement.lang || uiLocale || "en").toLowerCase();
      const preferredId = lang.startsWith("ko")
        ? "st3_f1_ko"
        : lang.startsWith("ja")
          ? "st3_f2_ja"
          : lang.startsWith("en")
            ? "af_heart"
            : "st3_f3_multi";
      const matched =
        PUBLIC_STATIC_VOICES.find((v) => v.id === preferredId) ||
        PUBLIC_STATIC_VOICES.find((v) => v.browserLocal);
      setActiveTab("free");
      setFreeChannel("local");
      if (matched) {
        hasExplicitVoiceSelectionRef.current = true;
        setSelectedVoice(matched);
        setText(matched.sampleText);
      }
      setErrorMessage(null);
      setRateLimitPrompt(false);
    };

    window.addEventListener("voxora:select-voice", handleSelectVoiceEvent);
    window.addEventListener("voxora:switch-local-free", handleSwitchLocalFree);
    return () => {
      window.removeEventListener("voxora:select-voice", handleSelectVoiceEvent);
      window.removeEventListener("voxora:switch-local-free", handleSwitchLocalFree);
    };
  }, [uiLocale]);

  // Hydrate live voices & monthly free quota status from backend
  useEffect(() => {
    if (isStaticPreview) return;
    let active = true;
    fetch("/api/voices")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { voices?: VoiceOption[] } | null) => {
        if (active && data?.voices && data.voices.length > 0) {
          const liveVoices = data.voices;
          setAllVoices(liveVoices);

          // If user deep-linked to a dynamic live voice (e.g. BreezeBlue voiceId), select it now
          const voiceParam =
            typeof window !== "undefined"
              ? new URLSearchParams(window.location.search).get("voice")?.trim()
              : undefined;
          const deepLinkedLive = voiceParam
            ? liveVoices.find((v) => v.id === voiceParam)
            : undefined;

          if (deepLinkedLive) {
            setSelectedVoice(deepLinkedLive);
            setText(deepLinkedLive.sampleText);
            if (deepLinkedLive.provider === "mimo") {
              setActiveTab("mimo");
            } else if (deepLinkedLive.provider === "breeze") {
              setActiveTab("breeze");
            } else {
              setActiveTab("free");
              const ch = getVoiceFreeChannel(deepLinkedLive);
              if (ch) setFreeChannel(ch);
            }
            return;
          }

          setSelectedVoice((current) => {
            if (liveVoices.some((v) => v.id === current.id)) {
              return current;
            }
            return (
              liveVoices.find((v) => v.provider === current.provider) ??
              liveVoices[0]
            );
          });
        }
      })
      .catch(() => {});

    refreshFreeQuota();

    return () => {
      active = false;
    };
  }, [isStaticPreview, refreshFreeQuota]);

  // Clean up audio, pending preview requests, and object URLs on unmount
  useEffect(() => {
    const cache = previewBlobCacheRef.current;
    return () => {
      previewAbortRef.current?.abort();
      if (previewAudioRef.current) {
        previewAudioRef.current.pause();
        previewAudioRef.current = null;
      }
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
      for (const blobUrl of cache.values()) {
        URL.revokeObjectURL(blobUrl);
      }
      cache.clear();
    };
  }, []);

  const [kokoroStatus, setKokoroStatus] = useState<KokoroEngineStatus>(() =>
    getKokoroStatus()
  );
  const [supertonicStatus, setSupertonicStatus] =
    useState<SupertonicEngineStatus>(() => getSupertonicStatus());

  useEffect(() => {
    const unsubKokoro = subscribeKokoroStatus(setKokoroStatus);
    const unsubSupertonic = subscribeSupertonicStatus(setSupertonicStatus);
    return () => {
      unsubKokoro();
      unsubSupertonic();
    };
  }, []);

  const [feedbackModalOpen, setFeedbackModalOpen] = useState(false);
  const [feedbackContext, setFeedbackContext] =
    useState<FeedbackContextInfo | null>(null);
  const feedbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current) {
        clearTimeout(feedbackTimerRef.current);
      }
    };
  }, []);

  const scheduleFeedbackPrompt = useCallback((ctx: FeedbackContextInfo) => {
    setFeedbackContext(ctx);
    if (typeof window === "undefined") return;
    try {
      const raw = window.localStorage.getItem("voxora_usability_feedback_v1");
      if (raw) {
        const state = JSON.parse(raw) as {
          dismissedForever?: boolean;
          submittedAt?: number;
          snoozedUntil?: number;
        };
        const now = Date.now();
        if (state.dismissedForever) return;
        if (
          typeof state.submittedAt === "number" &&
          now - state.submittedAt < 30 * 24 * 60 * 60 * 1000
        ) {
          return;
        }
        if (typeof state.snoozedUntil === "number" && now < state.snoozedUntil) {
          return;
        }
      }
    } catch {
      // Ignore localStorage parse errors
    }

    if (feedbackTimerRef.current) {
      clearTimeout(feedbackTimerRef.current);
    }
    feedbackTimerRef.current = setTimeout(() => {
      setFeedbackModalOpen(true);
    }, 1800);
  }, []);

  const handleFeedbackModalOpenChange = useCallback((nextOpen: boolean) => {
    setFeedbackModalOpen(nextOpen);
    if (!nextOpen && typeof window !== "undefined") {
      try {
        const raw = window.localStorage.getItem("voxora_usability_feedback_v1");
        const prev = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
        if (!prev.submittedAt && !prev.dismissedForever) {
          window.localStorage.setItem(
            "voxora_usability_feedback_v1",
            JSON.stringify({
              ...prev,
              snoozedUntil: Date.now() + 3 * 24 * 60 * 60 * 1000,
            })
          );
        }
      } catch {
        // Ignore storage errors
      }
    }
  }, []);

  const handleFeedbackSubmitted = useCallback(() => {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(
        "voxora_usability_feedback_v1",
        JSON.stringify({ submittedAt: Date.now() })
      );
    } catch {
      // Ignore storage errors
    }
  }, []);

  const handleFeedbackDismissForever = useCallback(() => {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(
        "voxora_usability_feedback_v1",
        JSON.stringify({ dismissedForever: true })
      );
    } catch {
      // Ignore storage errors
    }
  }, []);

  const freeBasicVoices = useMemo(
    () =>
      allVoices.filter(
        (v) => isFreeProvider(v.provider) && getVoiceFreeChannel(v) === "basic"
      ),
    [allVoices]
  );
  const freeMassiveVoices = useMemo(
    () =>
      allVoices.filter(
        (v) =>
          isFreeProvider(v.provider) && getVoiceFreeChannel(v) === "massive"
      ),
    [allVoices]
  );
  const freeLocalVoices = useMemo(
    () => allVoices.filter((v) => Boolean(v.browserLocal)),
    [allVoices]
  );
  const freeVoicesCount =
    freeBasicVoices.length + freeMassiveVoices.length + freeLocalVoices.length;

  const mimoVoices = useMemo(
    () => allVoices.filter((v) => v.provider === "mimo"),
    [allVoices]
  );
  const proVoices = useMemo(
    () => allVoices.filter((v) => v.provider === "breeze"),
    [allVoices]
  );

  const provider: TTSProviderName = selectedVoice.provider;
  const isPaidProvider = !isFreeProvider(provider);
  const isBrowserLocal = Boolean(selectedVoice.browserLocal);
  const requiresAuth =
    !isBrowserLocal && (isPaidProvider || provider === "google");
  const isSupertonicLocal = selectedVoice.browserEngine === "supertonic";
  const activeLocalStatus = isSupertonicLocal ? supertonicStatus : kokoroStatus;
  const selectedFreeChannel = getVoiceFreeChannel(selectedVoice);

  const maxChars = getMaxCharsForVoice(
    provider,
    selectedVoice.id,
    selectedFreeChannel
  );

  const costEstimate = useMemo(
    () => estimateProviderCost(provider, text),
    [provider, text]
  );

  // Automatic text language detection + same-style voice recommendation (for Free Google / Open-Source models)
  const [autoMatchVoice, setAutoMatchVoice] = useState(false);
  const [dismissedMismatchKey, setDismissedMismatchKey] = useState<
    string | null
  >(null);

  const detectedLang = useMemo(() => detectTextLanguage(text), [text]);
  const suggestedVoice = useMemo(
    () =>
      detectedLang
        ? findStyleMatchedVoice(selectedVoice, detectedLang, allVoices)
        : null,
    [selectedVoice, detectedLang, allVoices]
  );

  const mismatchKey =
    detectedLang && suggestedVoice
      ? `${selectedVoice.id}->${detectedLang.group}`
      : null;

  const applyMatchedVoice = useCallback((nextVoice: VoiceOption) => {
    setSelectedVoice(nextVoice);
    const nextChannel = getVoiceFreeChannel(nextVoice);
    if (nextChannel) {
      setActiveTab("free");
      setFreeChannel(nextChannel);
    }
    setDismissedMismatchKey(null);
    setErrorMessage(null);
  }, []);

  useEffect(() => {
    if (autoMatchVoice && suggestedVoice) {
      applyMatchedVoice(suggestedVoice);
    }
  }, [autoMatchVoice, suggestedVoice, applyMatchedVoice]);

  const isOverLimit = costEstimate.charCount > maxChars;
  const hasInsufficientCredits =
    isPaidProvider &&
    Boolean(user) &&
    profile !== null &&
    costEstimate.credits > profile.credits_balance;

  const filteredVoices = useMemo(() => {
    const source =
      activeTab === "free"
        ? freeChannel === "basic"
          ? freeBasicVoices
          : freeChannel === "local"
            ? freeLocalVoices
            : freeMassiveVoices
        : activeTab === "mimo"
          ? mimoVoices
          : proVoices;
    const q = searchQuery.trim().toLowerCase();

    return source.filter((v) => {
      if (languageFilter !== "all" && v.languageGroup !== languageFilter) {
        return false;
      }
      if (genderFilter !== "all" && v.gender !== genderFilter) {
        return false;
      }
      if (q) {
        const haystack = [
          v.name,
          v.nameZh ?? "",
          v.languageLabel,
          v.languageLabelZh ?? "",
          v.accent,
          v.engine,
          v.description,
          v.descriptionZh ?? "",
          ...v.tags,
          ...(v.tagsZh ?? []),
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [
    activeTab,
    freeChannel,
    freeBasicVoices,
    freeMassiveVoices,
    freeLocalVoices,
    mimoVoices,
    proVoices,
    languageFilter,
    genderFilter,
    searchQuery,
  ]);

  const handleTabChange = (nextTab: string) => {
    const resolvedTab: StudioTab =
      nextTab === "breeze"
        ? "breeze"
        : nextTab === "mimo"
          ? "mimo"
          : "free";
    setActiveTab(resolvedTab);
    const nextList =
      resolvedTab === "free"
        ? freeChannel === "basic"
          ? freeBasicVoices
          : freeChannel === "local"
            ? freeLocalVoices
            : freeMassiveVoices
        : resolvedTab === "mimo"
          ? mimoVoices
          : proVoices;
    if (nextList.length > 0 && !nextList.some((v) => v.id === selectedVoice.id)) {
      setSelectedVoice(nextList[0]);
    }
    setErrorMessage(null);
  };

  const handleFreeChannelChange = (nextChannel: FreeTierChannel) => {
    setFreeChannel(nextChannel);
    const nextList =
      nextChannel === "basic"
        ? freeBasicVoices
        : nextChannel === "local"
          ? freeLocalVoices
          : freeMassiveVoices;
    if (nextList.length > 0 && !nextList.some((v) => v.id === selectedVoice.id)) {
      setSelectedVoice(nextList[0]);
    }
    setErrorMessage(null);
  };

  const handleInsertAudioTag = (tag: string) => {
    const isBracketTag = tag.startsWith("[");
    const textarea = textareaRef.current;
    if (!textarea) {
      setText((prev) => {
        if (!prev) return `${tag}${isBracketTag ? "" : " "}`;
        const needLeadingSpace = !isBracketTag && !prev.endsWith(" ");
        return `${prev}${needLeadingSpace ? " " : ""}${tag}${isBracketTag ? "" : " "}`;
      });
      return;
    }

    const start = textarea.selectionStart ?? text.length;
    const end = textarea.selectionEnd ?? text.length;
    const prefix = text.slice(0, start);
    const suffix = text.slice(end);
    const spacerBefore =
      !isBracketTag && prefix.length > 0 && !/\s$/.test(prefix) ? " " : "";
    const spacerAfter =
      !isBracketTag && suffix.length > 0 && !/^\s/.test(suffix) ? " " : "";
    const nextText = `${prefix}${spacerBefore}${tag}${spacerAfter}${suffix}`;

    setText(nextText);
    requestAnimationFrame(() => {
      textarea.focus();
      const cursor =
        start + spacerBefore.length + tag.length + spacerAfter.length;
      textarea.setSelectionRange(cursor, cursor);
    });
  };

  const stopPreview = useCallback(() => {
    previewRequestIdRef.current += 1;
    if (previewAbortRef.current) {
      previewAbortRef.current.abort();
      previewAbortRef.current = null;
    }
    if (previewAudioRef.current) {
      previewAudioRef.current.onended = null;
      previewAudioRef.current.onerror = null;
      previewAudioRef.current.pause();
      previewAudioRef.current.currentTime = 0;
      previewAudioRef.current = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setPreviewLoadingVoiceId(null);
    setPreviewingVoiceId(null);
  }, []);

  const handlePreviewVoice = useCallback(
    async (voice: VoiceOption) => {
      if (
        previewingVoiceId === voice.id ||
        previewLoadingVoiceId === voice.id
      ) {
        stopPreview();
        return;
      }

      stopPreview();
      setPreviewError(null);
      const requestId = previewRequestIdRef.current;

      const playAudioUrl = async (url: string) => {
        if (previewRequestIdRef.current !== requestId) return;
        const audio = new Audio(url);
        previewAudioRef.current = audio;

        audio.onended = () => {
          if (previewRequestIdRef.current === requestId) {
            previewAudioRef.current = null;
            setPreviewingVoiceId(null);
          }
        };
        audio.onerror = () => {
          if (previewRequestIdRef.current === requestId) {
            previewAudioRef.current = null;
            setPreviewLoadingVoiceId(null);
            setPreviewingVoiceId(null);
            setPreviewError(
              isZh
                ? `音色「${voice.nameZh || voice.name}」音频播放失败，请稍后重试。`
                : `Failed to play audio preview for "${voice.name}". Please retry.`
            );
          }
        };

        setPreviewLoadingVoiceId(null);
        setPreviewingVoiceId(voice.id);
        try {
          await audio.play();
        } catch (playErr) {
          const isAutoplayBlocked =
            playErr instanceof DOMException && playErr.name === "NotAllowedError";
          if (isAutoplayBlocked) {
            previewAudioRef.current = null;
            setPreviewingVoiceId(null);
            setPreviewError(
              isZh
                ? "本地模型已下载并缓存完成，请再次点击试听按钮播放。"
                : "Local model is now cached and ready — click Preview again to play."
            );
            return;
          }
          throw playErr;
        }
      };

      // Static GitHub Pages demo mode (no backend API available)
      if (isStaticPreview) {
        if (voice.previewUrl && /^https?:\/\//i.test(voice.previewUrl)) {
          try {
            await playAudioUrl(voice.previewUrl);
            return;
          } catch {
            // fall through to matched browser speech demo in static-only preview
          }
        }
        if (typeof window === "undefined" || !("speechSynthesis" in window)) {
          return;
        }
        const targetLang = voice.languageCode.startsWith("cmn-TW")
          ? "zh-TW"
          : voice.languageCode.startsWith("yue")
            ? "zh-HK"
            : voice.languageCode.startsWith("cmn")
              ? "zh-CN"
              : voice.languageCode;
        const utterance = new SpeechSynthesisUtterance(
          stripInlineAudioTags(voice.sampleText)
        );
        utterance.lang = targetLang;
        const browserVoices = window.speechSynthesis.getVoices();
        const langPrefix = targetLang.split("-")[0].toLowerCase();
        const langCandidates = browserVoices.filter((bv) =>
          bv.lang.toLowerCase().startsWith(langPrefix)
        );
        const femaleHints = /female|woman|xiaoxiao|tingting|meijia|samantha|victoria|karen|kyoko|yuna|amélie|anna|mónica|zira|aria|jenny/i;
        const maleHints = /male|man|yunxi|yunjian|kangkang|daniel|alex|fred|otoya|thomas|mark|guy|davis|eric|george/i;
        const genderMatch = langCandidates.find((bv) =>
          voice.gender === "Female"
            ? femaleHints.test(bv.name)
            : voice.gender === "Male"
              ? maleHints.test(bv.name)
              : true
        );
        if (genderMatch || langCandidates[0]) {
          utterance.voice = genderMatch ?? langCandidates[0];
        }
        utterance.rate = 1.0;
        utterance.onend = () => {
          if (previewRequestIdRef.current === requestId) {
            setPreviewingVoiceId(null);
          }
        };
        utterance.onerror = () => {
          if (previewRequestIdRef.current === requestId) {
            setPreviewingVoiceId(null);
          }
        };
        setPreviewingVoiceId(voice.id);
        window.speechSynthesis.speak(utterance);
        return;
      }

      // Browser-local ONNX/WASM voices (Kokoro-82M & Supertonic 3): synthesize sample locally in Web Worker
      if (voice.browserLocal) {
        const isSt3 = voice.browserEngine === "supertonic";
        try {
          const cachedBlobUrl = previewBlobCacheRef.current.get(voice.id);
          if (cachedBlobUrl) {
            await playAudioUrl(cachedBlobUrl);
            return;
          }
          setPreviewLoadingVoiceId(voice.id);
          const result = isSt3
            ? await synthesizeWithBrowserSupertonic({
                text: voice.sampleText,
                styleName: voice.supertonicStyle,
                lang: voice.supertonicLang,
                speed: 1.05,
              })
            : await synthesizeWithBrowserKokoro({
                text: voice.sampleText,
                voiceId: voice.id,
                speed: 1.0,
              });
          if (previewRequestIdRef.current !== requestId) {
            URL.revokeObjectURL(result.blobUrl);
            return;
          }
          previewBlobCacheRef.current.set(voice.id, result.blobUrl);
          await playAudioUrl(result.blobUrl);
        } catch (err) {
          if (previewRequestIdRef.current === requestId) {
            setPreviewLoadingVoiceId(null);
            setPreviewingVoiceId(null);
            const { message, stack } = extractErrorMessageAndStack(err);
            const engineLabel = isSt3 ? "Supertonic 3" : "Kokoro";
            reportClientError({
              source: "tts.preview",
              severity: "error",
              message: `Local ${engineLabel} preview failed: ${message}`,
              stack,
              component: "StudioWorkspace",
              voiceId: voice.id,
              provider: isSt3 ? "supertonic-3" : "kokoro-local",
            });
            setPreviewError(
              isZh
                ? `本地 ${engineLabel} 试听失败：${message || "请确认浏览器支持 WASM/WebGPU 且网络可下载首次模型权重。"}`
                : `Browser-local ${engineLabel} preview failed: ${message || "Please retry."}`
            );
          }
        }
        return;
      }

      // Production Cloudflare Workers mode: ALWAYS serve through our permanent R2-cached
      // /api/voices/preview endpoint (zero repeated upstream model/CDN calls across all visitors)
      try {
        // 1. Instant in-memory session cache hit
        const cachedBlobUrl = previewBlobCacheRef.current.get(voice.id);
        if (cachedBlobUrl) {
          await playAudioUrl(cachedBlobUrl);
          return;
        }

        // 2. Fetch authentic MP3 permanently cached in Cloudflare R2 (`tts/previews/v1/`)
        setPreviewLoadingVoiceId(voice.id);
        const controller = new AbortController();
        previewAbortRef.current = controller;

        const res = await fetch(
          `/api/voices/preview?voiceId=${encodeURIComponent(voice.id)}`,
          { signal: controller.signal }
        );

        if (previewRequestIdRef.current !== requestId) return;

        if (!res.ok) {
          let detail = "";
          try {
            const errJson = (await res.json()) as { error?: string };
            detail = errJson.error || "";
          } catch {
            // ignore non-JSON error body
          }
          setPreviewLoadingVoiceId(null);
          setPreviewingVoiceId(null);
          setPreviewError(
            isZh
              ? `无法试听「${voice.nameZh || voice.name}」${detail ? `：${detail}` : "，请检查对应模型密钥配置。"}`
              : `Unable to preview "${voice.name}"${detail ? `: ${detail}` : "."}`
          );
          return;
        }

        const blob = await res.blob();
        if (previewRequestIdRef.current !== requestId) return;

        const blobUrl = URL.createObjectURL(blob);
        previewBlobCacheRef.current.set(voice.id, blobUrl);
        await playAudioUrl(blobUrl);
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        if (previewRequestIdRef.current === requestId) {
          setPreviewLoadingVoiceId(null);
          setPreviewingVoiceId(null);
          setPreviewError(
            isZh
              ? `试听「${voice.nameZh || voice.name}」时网络异常，请重试。`
              : `Network error while loading preview for "${voice.name}".`
          );
        }
      }
    },
    [previewingVoiceId, previewLoadingVoiceId, stopPreview, isStaticPreview, isZh]
  );

  // Bind voice selection and preview playback together so clicking either the card
  // or the play button always selects that voice as the active generation voice.
  const handleSelectAndPreviewVoice = useCallback(
    (voice: VoiceOption) => {
      setSelectedVoice(voice);
      setErrorMessage(null);
      void handlePreviewVoice(voice);
    },
    [handlePreviewVoice]
  );

  const createDemoWavUrl = (durationSeconds = 2.6): string => {
    const sampleRate = 22050;
    const numSamples = Math.floor(sampleRate * durationSeconds);
    const buffer = new ArrayBuffer(44 + numSamples * 2);
    const view = new DataView(buffer);
    const writeStr = (offset: number, s: string) => {
      for (let i = 0; i < s.length; i++)
        view.setUint8(offset + i, s.charCodeAt(i));
    };
    writeStr(0, "RIFF");
    view.setUint32(4, 36 + numSamples * 2, true);
    writeStr(8, "WAVE");
    writeStr(12, "fmt ");
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    writeStr(36, "data");
    view.setUint32(40, numSamples * 2, true);

    const freqs =
      provider === "breeze" ? [440, 554.37, 659.25] : [392, 493.88, 587.33];
    for (let i = 0; i < numSamples; i++) {
      const tSec = i / sampleRate;
      const env = Math.sin((Math.PI * i) / numSamples) * 0.22;
      const tone =
        freqs.reduce((acc, f) => acc + Math.sin(2 * Math.PI * f * tSec), 0) /
        freqs.length;
      const sample = Math.max(-1, Math.min(1, tone * env));
      view.setInt16(44 + i * 2, sample * 0x7fff, true);
    }

    return URL.createObjectURL(new Blob([buffer], { type: "audio/wav" }));
  };

  const handleGenerate = async () => {
    setErrorMessage(null);
    stopPreview();

    if (costEstimate.charCount === 0) {
      setErrorMessage(t.studio.errors.emptyText);
      return;
    }

    if (isOverLimit) {
      setErrorMessage(
        t.studio.errors.overLimit(
          maxChars.toLocaleString(),
          !isPaidProvider
            ? selectedFreeChannel === "local"
              ? isSupertonicLocal
                ? isZh
                  ? "本地免费版 (Supertonic 3)"
                  : "Browser Local (Supertonic 3)"
                : isZh
                  ? "本地免费版 (Kokoro)"
                  : "Browser Local (Kokoro)"
              : selectedFreeChannel === "massive"
                ? isZh
                  ? "免费海量版"
                  : "Free Massive"
                : isZh
                  ? "免费基础版"
                  : "Free Basic"
            : t.studio.enginePro
        )
      );
      return;
    }

    // Browser-local ONNX synthesis (Kokoro-82M / Supertonic 3: 100% client-side, 0 server cost, no Turnstile needed)
    if (isBrowserLocal) {
      const localEngine = isSupertonicLocal ? "supertonic-3" : "kokoro-local";
      trackEvent("tts_generate_start", {
        provider: localEngine,
        voice_id: selectedVoice.id,
        is_local: true,
        char_count: costEstimate.charCount,
      });
      setIsGenerating(true);
      try {
        const result = isSupertonicLocal
          ? await synthesizeWithBrowserSupertonic({
              text,
              styleName: selectedVoice.supertonicStyle,
              lang: selectedVoice.supertonicLang,
              speed: speakingRate,
            })
          : await synthesizeWithBrowserKokoro({
              text,
              voiceId: selectedVoice.id,
              speed: speakingRate,
            });
        const displayName =
          isZh && selectedVoice.nameZh ? selectedVoice.nameZh : selectedVoice.name;
        setGeneratedTrack({
          jobId: `local-${Date.now().toString(36)}`,
          audioUrl: result.blobUrl,
          provider,
          voiceId: selectedVoice.id,
          voiceName: displayName,
          charCount: costEstimate.charCount,
          billableUnits: costEstimate.billableUnits,
          creditsCharged: 0,
          cacheHit: false,
        });
        trackEvent("tts_generate_success", {
          provider: localEngine,
          voice_id: selectedVoice.id,
          is_local: true,
          char_count: costEstimate.charCount,
          credits_charged: 0,
        });
        scheduleFeedbackPrompt({
          provider: localEngine,
          voiceId: selectedVoice.id,
          voiceName: displayName,
          charCount: costEstimate.charCount,
          isBrowserLocal: true,
        });
      } catch (err) {
        const { message, stack } = extractErrorMessageAndStack(err);
        trackEvent("tts_generate_error", {
          provider: localEngine,
          voice_id: selectedVoice.id,
          is_local: true,
        });
        reportClientError({
          source: "tts.local",
          severity: "error",
          message: `Local ${isSupertonicLocal ? "Supertonic 3" : "Kokoro"} synthesis failed: ${message}`,
          stack,
          component: "StudioWorkspace",
          voiceId: selectedVoice.id,
          provider: localEngine,
          metadata: { charCount: costEstimate.charCount, speakingRate },
        });
        setErrorMessage(
          err instanceof Error
            ? err.message
            : isSupertonicLocal
              ? isZh
                ? "浏览器本地 Supertonic 3 合成失败，请检查网络连接（首次需下载约 398MB 模型权重）或切换至云端免费通道。"
                : "Browser-local Supertonic 3 synthesis failed. Please check your network for the first-time ~398 MB model download or switch to a cloud free voice."
              : isZh
                ? "浏览器本地 Kokoro 合成失败，请检查网络连接（首次需下载约 92MB 模型权重）或切换至云端免费通道。"
                : "Browser-local Kokoro synthesis failed. Please check your network for the first-time 92 MB model download or switch to a cloud free voice."
        );
      } finally {
        setIsGenerating(false);
      }
      return;
    }

    if (isStaticPreview) {
      setIsGenerating(true);
      await new Promise((r) => setTimeout(r, 450));
      const demoUrl = createDemoWavUrl();
      const displayName =
        isZh && selectedVoice.nameZh ? selectedVoice.nameZh : selectedVoice.name;
      setGeneratedTrack({
        jobId: `preview-${Date.now().toString(36)}`,
        audioUrl: demoUrl,
        provider,
        voiceId: selectedVoice.id,
        voiceName: `${displayName} (Preview)`,
        charCount: costEstimate.charCount,
        billableUnits: costEstimate.billableUnits,
        creditsCharged: 0,
        cacheHit: true,
      });
      scheduleFeedbackPrompt({
        provider,
        voiceId: selectedVoice.id,
        voiceName: displayName,
        charCount: costEstimate.charCount,
        isBrowserLocal: false,
      });
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(
          text.replace(/\[[^\]]+\]/g, "")
        );
        utter.lang = selectedVoice.languageCode.startsWith("cmn-TW")
          ? "zh-TW"
          : selectedVoice.languageCode.startsWith("yue")
            ? "zh-HK"
            : selectedVoice.languageCode.startsWith("cmn")
              ? "zh-CN"
              : selectedVoice.languageCode;
        utter.rate = speakingRate;
        window.speechSynthesis.speak(utter);
      }
      setIsGenerating(false);
      return;
    }

    if (requiresAuth && !user) {
      openAuthModal("register", "/");
      trackEvent("tts_auth_gate", {
        provider,
        voice_id: selectedVoice.id,
        is_paid: isPaidProvider,
      });
      return;
    }

    if (
      !isPaidProvider &&
      process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY &&
      !turnstileToken
    ) {
      setErrorMessage(t.studio.errors.turnstileRequired);
      return;
    }

    trackEvent("tts_generate_start", {
      provider,
      voice_id: selectedVoice.id,
      is_local: false,
      char_count: costEstimate.charCount,
    });
    setIsGenerating(true);
    setRateLimitPrompt(false);

    try {
      const response = await fetch("/api/tts/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text,
          voiceId: selectedVoice.id,
          voiceName: selectedVoice.name,
          provider,
          turnstileToken: !isPaidProvider ? turnstileToken : undefined,
          extraParams: {
            speakingRate,
            instructions:
              isPaidProvider && instructions.trim()
                ? instructions.trim()
                : undefined,
          },
        }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        const isExpectedUserRateLimit =
          response.status === 429 && data.code === "RATE_LIMIT_EXCEEDED";
        trackEvent("tts_generate_error", {
          provider,
          voice_id: selectedVoice.id,
          is_local: false,
          status: response.status,
          code: typeof data.code === "string" ? data.code : "unknown",
        });
        if (response.status >= 500 || (response.status === 429 && !isExpectedUserRateLimit)) {
          reportClientError({
            source: "tts.cloud",
            severity: response.status >= 500 ? "error" : "warning",
            message: `Cloud TTS HTTP ${response.status}: ${data.error || "Unknown error"}`,
            component: "StudioWorkspace",
            voiceId: selectedVoice.id,
            provider,
            metadata: {
              status: response.status,
              code: typeof data.code === "string" ? data.code : null,
              charCount: costEstimate.charCount,
            },
          });
        }
        setRateLimitPrompt(isExpectedUserRateLimit);
        setErrorMessage(data.error || t.studio.errors.generateFailed);
        if (data.code === "AUTH_REQUIRED") {
          openAuthModal("login", "/");
        }
        if (data.code === "FREE_QUOTA_EXHAUSTED") {
          refreshFreeQuota();
        }
        if (typeof data.remainingBalance === "number") {
          updateCreditsBalance(data.remainingBalance);
        }
        return;
      }

      setGeneratedTrack({
        jobId: data.jobId,
        audioUrl: data.audioUrl,
        provider: data.provider,
        voiceId: data.voiceId,
        voiceName: data.voiceName ?? selectedVoice.name,
        charCount: data.charCount,
        billableUnits: data.billableUnits,
        creditsCharged: data.creditsCharged,
        cacheHit: Boolean(data.cacheHit),
      });
      trackEvent("tts_generate_success", {
        provider: data.provider,
        voice_id: data.voiceId,
        is_local: false,
        char_count: data.charCount,
        credits_charged: data.creditsCharged ?? 0,
        cache_hit: Boolean(data.cacheHit),
      });
      scheduleFeedbackPrompt({
        provider: data.provider,
        voiceId: data.voiceId,
        voiceName: data.voiceName ?? selectedVoice.name,
        charCount: data.charCount,
        isBrowserLocal: false,
      });

      if (typeof data.remainingBalance === "number") {
        updateCreditsBalance(data.remainingBalance);
      }
    } catch (err) {
      const { message, stack } = extractErrorMessageAndStack(err);
      reportClientError({
        source: "tts.cloud",
        severity: "error",
        message: `Cloud TTS network error: ${message}`,
        stack,
        component: "StudioWorkspace",
        voiceId: selectedVoice.id,
        provider,
        metadata: { charCount: costEstimate.charCount },
      });
      setErrorMessage(t.studio.errors.networkError);
    } finally {
      setIsGenerating(false);
      if (!isPaidProvider) {
        setTurnstileResetKey((prev) => prev + 1);
      }
    }
  };

  const langFilterOptions: Array<{ key: LangFilter; label: string }> = isZh
    ? [
        { key: "all", label: "全部" },
        { key: "zh", label: "中文/粤语" },
        { key: "en", label: "英文" },
        { key: "ja", label: "日语" },
        { key: "ko", label: "韩语" },
        { key: "eu", label: "欧语" },
        { key: "global", label: "阿/印/东南亚" },
      ]
    : [
        { key: "all", label: "All" },
        { key: "zh", label: "Chinese" },
        { key: "en", label: "English" },
        { key: "ja", label: "Japanese" },
        { key: "ko", label: "Korean" },
        { key: "eu", label: "European" },
        { key: "global", label: "Global+" },
      ];

  const genderFilterOptions: Array<{ key: GenderFilter; label: string }> = isZh
    ? [
        { key: "all", label: "不限性别" },
        { key: "Female", label: "女声" },
        { key: "Male", label: "男声" },
      ]
    : [
        { key: "all", label: "All" },
        { key: "Female", label: "Female" },
        { key: "Male", label: "Male" },
      ];

  const selectedVoiceDisplayName =
    isZh && selectedVoice.nameZh ? selectedVoice.nameZh : selectedVoice.name;
  const selectedVoiceLangLabel =
    isZh && selectedVoice.languageLabelZh
      ? selectedVoice.languageLabelZh
      : selectedVoice.languageLabel;

  return (
    <div className="mx-auto max-w-7xl px-4 py-7 sm:px-6 sm:py-9 lg:px-8">
      {/* Studio Heading & Live Telemetry */}
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-[-0.03em] text-[#0e1413] sm:text-[32px] sm:leading-[1.12]">
            {t.studio.title}
          </h1>
          <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-[#55615e]">
            {t.studio.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#596562] sm:max-w-[520px] sm:justify-end">
          {/* Precision Live Acoustic Signal Indicator */}
          <span
            aria-live="polite"
            className={cn(
              "inline-flex items-center gap-2 rounded-full border px-3 py-1 font-mono text-[11px] font-medium transition-all duration-200",
              isGenerating || previewingVoiceId
                ? isPaidProvider
                  ? "border-amber-300 bg-amber-50/90 text-amber-950 shadow-2xs"
                  : "border-teal-300 bg-teal-50/90 text-teal-950 shadow-2xs"
                : "border-[#dfe3de] bg-white/90 text-[#495552] shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]"
            )}
          >
            <span className="flex h-3.5 items-center gap-[2px]" aria-hidden="true">
              {[45, 85, 100, 70, 40].map((h, i) => (
                <span
                  key={i}
                  style={{
                    height: `${Math.round((h / 100) * 12)}px`,
                    animationDelay: `${i * 0.14}s`,
                  }}
                  className={cn(
                    "w-[2px] rounded-full transition-colors",
                    isGenerating || previewingVoiceId
                      ? isPaidProvider
                        ? "voxora-eq-bar bg-amber-600"
                        : "voxora-eq-bar bg-teal-600"
                      : "voxora-eq-bar-idle bg-teal-700/55"
                  )}
                />
              ))}
            </span>
            <span className="tabular-nums">
              {isGenerating
                ? isZh
                  ? "声学合成中"
                  : "SYNTHESIZING"
                : previewingVoiceId
                  ? isZh
                    ? "音色试听中"
                    : "PLAYING"
                  : "24 kHz · MP3"}
            </span>
          </span>

          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#dfe3de] bg-white/90 px-2.5 py-1 text-[11px] font-medium text-[#3b4744]">
            <span className="h-1.5 w-1.5 rounded-full bg-teal-600" />
            {t.studio.freeChip}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#dfe3de] bg-white/90 px-2.5 py-1 text-[11px] font-medium text-[#3b4744]">
            <span className="h-1.5 w-1.5 rounded-full bg-amber-600" />
            {t.studio.proChip}
          </span>
        </div>
      </div>

      {/* Architectural Lead-Gen Banner (visible to signed-out visitors) */}
      {!user && (
        <div className="studio-surface mb-5 flex flex-col gap-3 rounded-2xl px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3.5">
            <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0e1b1a] text-teal-300 shadow-[inset_0_1px_0_rgba(255,255,255,0.14)]">
              <Gift className="h-4 w-4" />
            </span>
            <div>
              <p className="text-sm font-semibold tracking-[-0.01em] text-[#0e1413]">
                {t.studio.leadBannerTitle}
              </p>
              <p className="mt-0.5 text-xs leading-relaxed text-[#596562]">
                {t.studio.leadBannerDesc}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <Button asChild size="sm" variant="outline">
              <Link href="/pricing">{t.studio.leadBannerPricing}</Link>
            </Button>
            <Button
              size="sm"
              variant="default"
              onClick={() => openAuthModal("register", "/")}
              className="group"
            >
              <span>{t.studio.leadBannerCta}</span>
              <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
            </Button>
          </div>
        </div>
      )}

      {/* Main Two-Column Acoustic Studio Workspace */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* LEFT COLUMN: Script Deck, Acoustic Controls & Obsidian Output Monitor */}
        <section
          aria-label="Text-to-speech script editor"
          className="flex flex-col gap-4 lg:col-span-7"
        >
          <div className="studio-surface rounded-2xl p-5 sm:p-6">
            {/* Active Voice Console Header */}
            <div className="mb-4 flex items-center justify-between gap-2 border-b border-[#eaede9] pb-3.5">
              <div className="flex min-w-0 flex-wrap items-center gap-2 sm:flex-nowrap">
                <Badge variant={isPaidProvider ? "pro" : "free"} className="shrink-0">
                  {provider === "breeze" ? (
                    <>
                      <Sparkles className="h-3 w-3" />
                      {t.studio.enginePro}
                    </>
                  ) : provider === "mimo" ? (
                    <>
                      <Sparkles className="h-3 w-3" />
                      {isZh ? "收费 · 小米 MiMo-V2.5" : "Paid · MiMo-V2.5-TTS"}
                    </>
                  ) : provider === "opensource" ? (
                    isZh ? "免费海量 · 开源 TTS" : "Free Massive · Open-Source TTS"
                  ) : selectedFreeChannel === "massive" ? (
                    isZh ? "免费海量 · WaveNet/Standard" : "Free Massive · WaveNet"
                  ) : (
                    t.studio.engineFree
                  )}
                </Badge>
                <span className="truncate text-sm font-semibold tracking-[-0.01em] text-[#0e1413]">
                  {selectedVoiceDisplayName}
                </span>
                <span className="hidden xl:inline shrink-0 font-mono text-[11px] text-[#7a8683]">
                  · {selectedVoiceLangLabel}
                </span>
              </div>

              <div className="flex shrink-0 items-center gap-1">
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => setText(selectedVoice.sampleText)}
                >
                  {t.studio.useSample}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => setText("")}
                  disabled={text.length === 0}
                  aria-label={t.studio.clear}
                >
                  <Eraser className="h-3.5 w-3.5" />
                  {t.studio.clear}
                </Button>
              </div>
            </div>

            {/* Expressive Audio Tags (BreezeBlue) + Style / Voice Design Instructions (MiMo & BreezeBlue) */}
            {isPaidProvider && (
              <div className="mb-4 space-y-3 rounded-xl border border-[#ece9e2] bg-[#faf8f4] p-3.5">
                {provider === "breeze" && (() => {
                  const useChineseTags =
                    /[\u4e00-\u9fff]/.test(text) ||
                    (text.trim().length === 0 &&
                      selectedVoice.languageGroup === "zh");
                  const activePresets = useChineseTags
                    ? AUDIO_TAG_PRESETS_ZH
                    : AUDIO_TAG_PRESETS_EN;

                  return (
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="mr-1 text-[11px] font-medium text-[#6b6357]">
                          {t.studio.audioTagsLabel}
                        </span>
                        {activePresets.map((preset) => (
                          <button
                            key={preset.tag}
                            type="button"
                            onClick={() => handleInsertAudioTag(preset.tag)}
                            className="rounded-lg border border-amber-200/90 bg-white px-2 py-0.5 font-mono text-[11px] font-medium text-amber-900 shadow-2xs transition-all hover:-translate-y-[0.5px] hover:border-amber-300 hover:bg-amber-50 active:translate-y-0 cursor-pointer"
                          >
                            {t.studio.audioTags[preset.tag] ?? preset.tag}
                          </button>
                        ))}
                      </div>
                      <p className="text-[11px] leading-snug text-[#787166]">
                        {isZh
                          ? "点击插入光标处，BreezeBlue 会将其演绎为对应声音动作（不会念出标签文字）；中文脚本用 [方括号]，英文脚本用 (圆括号)。"
                          : "Inserted at cursor — BreezeBlue performs these as vocal actions instead of reading the tag text aloud (English uses parentheses, Chinese uses square brackets)."}
                      </p>
                    </div>
                  );
                })()}

                <div>
                  <label
                    htmlFor="voice-design-instructions"
                    className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-[#4e483f]"
                  >
                    <Wand2 className="h-3.5 w-3.5 text-amber-700" />
                    {selectedVoice.id === "mimo_voicedesign"
                      ? isZh
                        ? "MiMo 文字捏声描述（必填：描述年龄、性别、音色与情绪）"
                        : "MiMo Voice Design Prompt (describe age, timbre, accent & emotion)"
                      : t.studio.instructionsLabel}
                  </label>
                  <input
                    id="voice-design-instructions"
                    type="text"
                    value={instructions}
                    onChange={(e) => setInstructions(e.target.value)}
                    maxLength={500}
                    placeholder={
                      selectedVoice.id === "mimo_voicedesign"
                        ? isZh
                          ? "例如：25岁温柔清亮的南方女生，说话带一点笑意，语速轻快自然..."
                          : "e.g., Warm 28-year-old female radio host, calm smile, slightly husky texture..."
                        : t.studio.instructionsPlaceholder
                    }
                    className="w-full rounded-xl border border-[#e3dfd7] bg-white px-3.5 py-2 text-xs text-[#0e1413] placeholder:text-[#969086] transition-all focus:border-amber-600 focus:outline-none focus:ring-3 focus:ring-amber-600/12"
                  />
                </div>
              </div>
            )}

            {/* Unified Recessed Script Editor Frame + Integrated Telemetry Footer */}
            <div
              className={cn(
                "overflow-hidden rounded-2xl border bg-[#f7f9f7] transition-all duration-200 focus-within:bg-white",
                isOverLimit
                  ? "border-red-400 focus-within:border-red-500 focus-within:ring-3 focus-within:ring-red-500/12"
                  : isPaidProvider
                    ? "border-[#dfe3de] focus-within:border-amber-600/80 focus-within:ring-3 focus-within:ring-amber-600/10"
                    : "border-[#dfe3de] focus-within:border-teal-700/75 focus-within:ring-3 focus-within:ring-teal-700/10"
              )}
            >
              <label htmlFor="tts-script-input" className="sr-only">
                Text to convert to speech
              </label>
              <textarea
                id="tts-script-input"
                ref={textareaRef}
                value={text}
                onChange={(e) => setText(e.target.value)}
                rows={5}
                placeholder={
                  isPaidProvider
                    ? t.studio.placeholderPro
                    : t.studio.placeholderFree
                }
                className="block w-full resize-y bg-transparent px-4 pt-4 pb-3 text-[15px] leading-relaxed text-[#0e1413] placeholder:text-[#939e9b] focus:outline-none"
              />

              {/* Seamless Integrated Character & Cost Telemetry Strip */}
              <div className="border-t border-[#e7ebe7] bg-white/80 px-4 py-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 font-mono tabular-nums">
                    <span
                      className={cn(
                        "font-semibold",
                        isOverLimit ? "text-red-600" : "text-[#0e1413]"
                      )}
                    >
                      {costEstimate.charCount.toLocaleString()}
                    </span>
                    <span className="text-[#a3aeab]">/</span>
                    <span className="text-[#636f6c]">
                      {maxChars.toLocaleString()} {t.studio.charsLabel}
                    </span>
                    {isPaidProvider && costEstimate.charCount > 0 && (
                      <span className="hidden sm:inline text-[#7a8683]">
                        {t.studio.unitsFormula(
                          costEstimate.cjkCount,
                          costEstimate.otherCount,
                          costEstimate.billableUnits
                        )}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 font-mono tabular-nums">
                    {!isPaidProvider ? (
                      <span className="font-semibold text-teal-800">
                        {t.studio.freeCostLabel}
                      </span>
                    ) : (
                      <span
                        className={cn(
                          "inline-flex items-center gap-1 font-semibold",
                          hasInsufficientCredits ? "text-red-600" : "text-amber-800"
                        )}
                      >
                        <Coins className="h-3.5 w-3.5" />
                        {t.studio.proCostLabel(costEstimate.credits)}
                      </span>
                    )}
                  </div>
                </div>

                {/* Hairline Precision Progress Meter */}
                <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-[#e6eae6]">
                  <div
                    style={{
                      width: `${Math.min(
                        100,
                        (costEstimate.charCount / maxChars) * 100
                      )}%`,
                    }}
                    className={cn(
                      "h-full rounded-full transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]",
                      isOverLimit
                        ? "bg-red-500"
                        : isPaidProvider
                          ? "bg-amber-600"
                          : "bg-teal-600"
                    )}
                  />
                </div>

                {isPaidProvider && (
                  <p className="mt-1.5 text-[11px] text-[#6d7976]">
                    {t.studio.breezeBillingHintPrefix}
                    <strong className="font-medium text-[#2c3634]">
                      {t.studio.breezeBillingHintZero}
                    </strong>
                    .
                  </p>
                )}
              </div>
            </div>

            {/* Smart Language Detection + One-Click Same-Style Voice Switch (Free Google / Open-Source models) */}
            {!isPaidProvider &&
              detectedLang &&
              suggestedVoice &&
              mismatchKey &&
              dismissedMismatchKey !== mismatchKey && (
                <div className="voxora-fade-up mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-teal-200/90 bg-teal-50/75 px-3.5 py-2.5 text-xs text-teal-950">
                  <div className="flex min-w-0 items-center gap-2">
                    <Languages className="h-4 w-4 shrink-0 text-teal-700" />
                    <span className="leading-snug">
                      {isZh ? (
                        <>
                          检测到输入为
                          <strong className="mx-0.5 font-semibold">
                            {detectedLang.labelZh}
                          </strong>
                          ，当前为{selectedVoiceLangLabel}音色 · 推荐同风格：
                          <strong className="ml-0.5 font-semibold">
                            {suggestedVoice.nameZh || suggestedVoice.name}
                          </strong>
                        </>
                      ) : (
                        <>
                          Detected{" "}
                          <strong className="font-semibold">
                            {detectedLang.labelEn}
                          </strong>{" "}
                          text while using a {selectedVoiceLangLabel} voice ·
                          Matched:{" "}
                          <strong className="font-semibold">
                            {suggestedVoice.name}
                          </strong>
                        </>
                      )}
                    </span>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <Button
                      type="button"
                      size="sm"
                      variant="default"
                      className="h-7 px-2.5 text-[11px]"
                      onClick={() => applyMatchedVoice(suggestedVoice)}
                    >
                      {isZh ? "一键切换音色" : "Switch Voice"}
                    </Button>
                    <button
                      type="button"
                      onClick={() => {
                        setAutoMatchVoice(true);
                        applyMatchedVoice(suggestedVoice);
                      }}
                      className="rounded-lg border border-teal-300 bg-white px-2 py-1 text-[11px] font-medium text-teal-900 transition-colors hover:bg-teal-100 cursor-pointer"
                    >
                      {isZh ? "开启自动匹配" : "Auto-Match"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setDismissedMismatchKey(mismatchKey)}
                      aria-label={isZh ? "忽略提示" : "Dismiss"}
                      className="rounded-lg p-1 text-teal-700 hover:bg-teal-100 cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )}

            {!isPaidProvider && autoMatchVoice && (
              <div className="mt-2.5 flex items-center justify-between gap-2 rounded-xl border border-[#e3e6e2] bg-[#f8faf8] px-3 py-1.5 text-[11px] text-[#55615e]">
                <span className="inline-flex items-center gap-1.5">
                  <Languages className="h-3.5 w-3.5 text-teal-700" />
                  {isZh
                    ? "已开启「自动识语种切换同风格音色」"
                    : "Auto-matching same-style voice to detected input language"}
                </span>
                <button
                  type="button"
                  onClick={() => setAutoMatchVoice(false)}
                  className="font-medium text-[#596562] underline underline-offset-2 hover:text-[#0e1413] cursor-pointer"
                >
                  {isZh ? "关闭" : "Turn off"}
                </button>
              </div>
            )}

            {/* Precision Speaking Rate Deck with Quick-Snap Presets */}
            <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl border border-[#e5e8e4] bg-[#f8faf8] px-4 py-3 sm:flex-nowrap">
              <div className="flex shrink-0 items-center gap-2 text-xs font-medium text-[#374340]">
                <SlidersHorizontal className="h-3.5 w-3.5 text-[#6b7774]" />
                <span>{t.studio.speakingSpeed}</span>
              </div>

              <div className="flex-1 min-w-[140px]">
                <Slider
                  value={[speakingRate]}
                  min={0.75}
                  max={1.5}
                  step={0.05}
                  accent={isPaidProvider ? "amber" : "teal"}
                  onValueChange={([val]) => setSpeakingRate(val)}
                  aria-label={t.studio.speakingSpeed}
                />
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <div className="hidden sm:flex items-center gap-0.5 rounded-lg bg-[#ecefec] p-0.5">
                  {[0.85, 1.0, 1.25].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setSpeakingRate(preset)}
                      className={cn(
                        "rounded-md px-1.5 py-0.5 font-mono text-[10px] font-medium tabular-nums transition-all cursor-pointer",
                        Math.abs(speakingRate - preset) < 0.01
                          ? "bg-white text-[#0e1413] shadow-2xs"
                          : "text-[#6d7976] hover:text-[#0e1413]"
                      )}
                    >
                      {preset}×
                    </button>
                  ))}
                </div>
                <span className="w-12 text-right font-mono text-xs font-semibold tabular-nums text-[#0e1413]">
                  {speakingRate.toFixed(2)}x
                </span>
              </div>
            </div>

            {/* Cloudflare Turnstile (Required for cloud Free Tier requests; skipped for browser-local engines) */}
            {!isPaidProvider && !isBrowserLocal && (!requiresAuth || Boolean(user)) && (
              <div className="mt-4">
                <TurnstileWidget
                  onVerify={(token) => setTurnstileToken(token)}
                  onExpire={() => setTurnstileToken("")}
                  resetKey={turnstileResetKey}
                />
              </div>
            )}

            {/* Browser-Local ONNX Engine Status & Download Progress (Kokoro-82M / Supertonic 3) */}
            {isBrowserLocal && (
              <div className="mt-4 rounded-xl border border-sky-200/90 bg-sky-50/75 px-3.5 py-2.5 text-xs text-sky-950">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-medium">
                    <Cpu className="h-3.5 w-3.5 shrink-0 text-sky-700" />
                    <span>
                      {activeLocalStatus.phase === "loading"
                        ? isSupertonicLocal
                          ? isZh
                            ? "正在下载浏览器本地模型 Supertonic 3（约 398 MB，31 语种，仅首次缓存）..."
                            : "Downloading browser-local Supertonic 3 model (~398 MB, 31 languages, one-time cache)..."
                          : isZh
                            ? "正在下载浏览器本地模型 Kokoro-82M（约 92 MB，仅首次需要）..."
                            : "Downloading browser-local Kokoro-82M model (~92 MB, one-time cache)..."
                        : activeLocalStatus.phase === "ready"
                          ? isSupertonicLocal
                            ? isZh
                              ? "Supertonic 3 本地引擎已就绪 · 31 语种 44.1 kHz WebGPU/WASM 离线推理，0 积分无限用"
                              : "Supertonic 3 local engine ready · 31 languages, 44.1 kHz WebGPU/WASM, 0 credits"
                            : isZh
                              ? "Kokoro-82M 本地引擎已就绪 · 100% 浏览器离线推理，0 积分无限用"
                              : "Kokoro-82M local engine ready · 100% on-device, 0 credits, private"
                          : isSupertonicLocal
                            ? isZh
                              ? "浏览器本地运行 Supertonic 3（支持韩/日/英/法/德/西等 31 语种）· 首次合成将下载约 398 MB 权重并自动缓存"
                              : "Runs Supertonic 3 (31 languages incl. Korean, Japanese & English) locally in your browser · First run caches ~398 MB weights"
                            : isZh
                              ? "浏览器本地运行 Kokoro-82M（英文）· 首次合成将下载约 92 MB 权重并自动缓存"
                              : "Runs Kokoro-82M (English) locally in your browser · First run caches ~92 MB weights"}
                    </span>
                  </div>
                  {activeLocalStatus.phase === "loading" && (
                    <span className="shrink-0 font-mono text-[11px] font-semibold tabular-nums text-sky-800">
                      {activeLocalStatus.progress}%
                    </span>
                  )}
                </div>
                {activeLocalStatus.phase === "loading" && (
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-sky-200/80">
                    <div
                      className="h-full rounded-full bg-sky-600 transition-all duration-300"
                      style={{ width: `${Math.max(4, activeLocalStatus.progress)}%` }}
                    />
                  </div>
                )}
              </div>
            )}

            {/* Error Alert */}
            {errorMessage && (
              <div
                role="alert"
                className="voxora-fade-up mt-4 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50/90 px-3.5 py-3 text-xs text-red-800"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                <div className="flex-1">
                  <p>{errorMessage}</p>
                  {rateLimitPrompt && (
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      {!user && (
                        <button
                          type="button"
                          onClick={() => openAuthModal("register", "/")}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#0e1b1a] px-3 py-1.5 text-[11px] font-semibold text-white transition-colors hover:bg-teal-900"
                        >
                          <span>
                            {uiLocale === "zh"
                              ? "免费注册解锁 30 次/天 + 100 积分"
                              : uiLocale === "ko"
                                ? "무료 가입 (일 30회 + 100 크레딧)"
                                : uiLocale === "ja"
                                  ? "無料登録で30回/日 + 100クレジット"
                                  : "Sign Up Free (30/day + 100 Credits)"}
                          </span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          const lang = selectedVoice.languageCode.toLowerCase();
                          const preferredLocalId = lang.startsWith("ko")
                            ? "st3_f1_ko"
                            : lang.startsWith("ja")
                              ? "st3_f2_ja"
                              : lang.startsWith("en")
                                ? "af_heart"
                                : "st3_f3_multi";
                          const localVoice =
                            allVoices.find((v) => v.id === preferredLocalId) ||
                            allVoices.find(
                              (v) => getVoiceFreeChannel(v) === "local"
                            );
                          setActiveTab("free");
                          setFreeChannel("local");
                          if (localVoice) {
                            hasExplicitVoiceSelectionRef.current = true;
                            setSelectedVoice(localVoice);
                          }
                          setErrorMessage(null);
                          setRateLimitPrompt(false);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-teal-700/30 bg-white px-3 py-1.5 text-[11px] font-semibold text-teal-900 transition-colors hover:bg-teal-50"
                      >
                        <span>
                          {uiLocale === "zh"
                            ? "改用浏览器本地免费版（3,000 字不限次）"
                            : uiLocale === "ko"
                              ? "브라우저 로컬 무료 사용 (3,000자 무제한)"
                              : uiLocale === "ja"
                                ? "ブラウザローカル無料版へ切替 (3,000字)"
                                : "Switch to Browser-Local Free (3,000 chars, Unlimited)"}
                        </span>
                      </button>
                    </div>
                  )}
                  {errorMessage.toLowerCase().includes("insufficient credits") && (
                    <Link
                      href="/pricing"
                      className="mt-1.5 inline-block font-semibold underline underline-offset-2 hover:text-red-950"
                    >
                      {t.studio.topUpLink}
                    </Link>
                  )}
                </div>
              </div>
            )}

            {/* Monthly Free Quota Exhausted Banner (linked directly to Google TTS API usage) */}
            {provider === "google" &&
              freeQuota &&
              (() => {
                const selectedGroup = selectedVoice.id.includes("-Chirp3-HD-")
                  ? "chirp3_hd"
                  : selectedVoice.id.includes("-Neural2-")
                    ? "neural2"
                    : "wavenet_standard";
                const isGroupExhausted = freeQuota.groups[selectedGroup]?.exhausted;
                if (!freeQuota.allFreeExhausted && !isGroupExhausted) {
                  return null;
                }
                const fallbackFreeVoice = !freeQuota.allFreeExhausted
                  ? allVoices.find((v) => {
                      if (v.provider !== "google") return false;
                      const g = v.id.includes("-Chirp3-HD-")
                        ? "chirp3_hd"
                        : v.id.includes("-Neural2-")
                          ? "neural2"
                          : "wavenet_standard";
                      return !freeQuota.groups[g]?.exhausted;
                    })
                  : null;
                const paidSampleVoice = allVoices.find(
                  (v) => v.provider === "mimo" || v.provider === "breeze"
                );

                return (
                  <div
                    role="status"
                    className="mt-4 flex flex-col gap-2.5 rounded-xl border border-amber-300/90 bg-amber-50/85 px-4 py-3 text-xs text-amber-950 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex items-start gap-2">
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                      <div>
                        <p className="font-semibold">
                          {freeQuota.allFreeExhausted
                            ? isZh
                              ? "当月免费语音额度已用完（下月 1 日自动重置）"
                              : "Monthly free voice quota has been reached (resets on the 1st of next month)"
                            : isZh
                              ? "当前免费通道本月额度已用完"
                              : "This free voice channel has reached its monthly limit"}
                        </p>
                        <p className="mt-0.5 text-amber-900/90">
                          {freeQuota.allFreeExhausted
                            ? isZh
                              ? "可切换使用小米 MiMo-V2.5 或 BreezeBlue v2 收费音色（注册即赠 100 体验积分），已缓存的相同文案仍可免费秒出。"
                              : "Switch to Xiaomi MiMo-V2.5 or BreezeBlue v2 (100 free trial credits on signup). Previously cached text remains instant."
                            : isZh
                              ? "你可以一键切换至仍有剩余额度的其他免费音色，或体验收费情感模型。"
                              : "Switch to another available free voice channel or try our paid expressive models."}
                        </p>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {fallbackFreeVoice && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => applyMatchedVoice(fallbackFreeVoice)}
                        >
                          {isZh ? "切到可用免费音色" : "Switch free voice"}
                        </Button>
                      )}
                      {paidSampleVoice && (
                        <Button
                          type="button"
                          size="sm"
                          variant="pro"
                          onClick={() => {
                            setActiveTab(
                              paidSampleVoice.provider === "mimo"
                                ? "mimo"
                                : "breeze"
                            );
                            applyMatchedVoice(paidSampleVoice);
                          }}
                        >
                          {isZh ? "体验收费模型" : "Try Paid Voices"}
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })()}

            {/* Primary Generate Action Bar */}
            <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="text-xs text-[#636f6c]">
                {isPaidProvider && !user ? (
                  <span>
                    {t.studio.signInTrialHintPrefix}
                    <strong className="font-semibold text-[#0e1413]">
                      {t.studio.signInTrialHintStrong}
                    </strong>
                    .
                  </span>
                ) : requiresAuth && !user ? (
                  <span>
                    {isZh
                      ? "免费注册 / 登录后即可 0 积分使用 Google 音色（另赠 100 体验积分）；本地离线模型免登录可用。"
                      : "Register or sign in for free to use Google voices (0 credits + 100 trial credits); local offline models work without signing in."}
                  </span>
                ) : hasInsufficientCredits ? (
                  <span className="text-red-700">
                    {t.studio.insufficientHint(
                      costEstimate.credits,
                      profile?.credits_balance ?? 0
                    )}{" "}
                    <Link
                      href="/pricing"
                      className="font-semibold underline underline-offset-2"
                    >
                      {t.studio.addCredits}
                    </Link>
                  </span>
                ) : isBrowserLocal ? (
                  <span>
                    {isSupertonicLocal
                      ? isZh
                        ? "输出格式：WAV · 44.1 kHz 浏览器本地即时下载"
                        : "Output format: WAV · 44.1 kHz browser-local instant download"
                      : isZh
                        ? "输出格式：WAV · 24 kHz 浏览器本地即时下载"
                        : "Output format: WAV · 24 kHz browser-local instant download"}
                  </span>
                ) : (
                  <span>{t.studio.outputHint}</span>
                )}
              </div>

              <Button
                id="generate-speech-btn"
                type="button"
                size="lg"
                variant={isPaidProvider ? "pro" : "default"}
                onClick={() => void handleGenerate()}
                disabled={
                  isGenerating ||
                  costEstimate.charCount === 0 ||
                  isOverLimit ||
                  hasInsufficientCredits
                }
                className="w-full sm:w-auto sm:min-w-[204px]"
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>{t.studio.synthesizing}</span>
                  </>
                ) : requiresAuth && !user && !isStaticPreview ? (
                  <span>{t.studio.signInToGenerate}</span>
                ) : isPaidProvider ? (
                  <>
                    <Sparkles className="h-4 w-4" />
                    <span>{t.studio.generatePro(costEstimate.credits)}</span>
                  </>
                ) : provider === "google" &&
                  freeQuota &&
                  (freeQuota.allFreeExhausted ||
                    freeQuota.groups[
                      selectedVoice.id.includes("-Chirp3-HD-")
                        ? "chirp3_hd"
                        : selectedVoice.id.includes("-Neural2-")
                          ? "neural2"
                          : "wavenet_standard"
                    ]?.exhausted) ? (
                  <span>
                    {isZh ? "当月免费额度已用完" : "Monthly Free Quota Reached"}
                  </span>
                ) : (
                  <span>{t.studio.generateFree}</span>
                )}
              </Button>
            </div>
          </div>

          {/* Machined Obsidian Acoustic Monitor / Live Audio Player Console */}
          {isGenerating ? (
            <div
              className={cn(
                "voxora-fade-up rounded-2xl p-5 text-white",
                isPaidProvider ? "studio-console-pro" : "studio-console"
              )}
            >
              <div className="mb-3 flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.12em] text-white/55">
                <span className="inline-flex items-center gap-2">
                  <span
                    className={cn(
                      "h-1.5 w-1.5 rounded-full animate-pulse",
                      isPaidProvider ? "bg-amber-400" : "bg-teal-400"
                    )}
                  />
                  {isZh ? "ACOUSTIC SYNTHESIS · 运行中" : "ACOUSTIC SYNTHESIS · LIVE"}
                </span>
                <span>
                  {selectedVoice.engine} · {isSupertonicLocal ? "44.1 kHz" : "24 kHz"}
                </span>
              </div>

              <div className="h-16 w-full overflow-hidden rounded-xl bg-black/30 ring-1 ring-white/[0.06]">
                <AcousticWaveCanvas
                  mode="synthesizing"
                  accent={isPaidProvider ? "amber" : "teal"}
                />
              </div>

              <div className="mt-3 flex items-center justify-between text-xs">
                <p className="font-medium text-white/90">
                  {isZh
                    ? `正在为「${selectedVoiceDisplayName}」声学合成语音...`
                    : `Synthesizing acoustic waveform for "${selectedVoiceDisplayName}"...`}
                </p>
                <span className="font-mono text-[11px] text-white/45">
                  {isBrowserLocal ? "WAV" : "MP3"}
                </span>
              </div>
            </div>
          ) : generatedTrack ? (
            <div className="space-y-2.5">
              <AudioPlayer
                src={generatedTrack.audioUrl}
                title={`${generatedTrack.voiceName} · ${
                  generatedTrack.provider === "breeze"
                    ? t.studio.enginePro
                    : generatedTrack.provider === "mimo"
                      ? isZh
                        ? "收费 · 小米 MiMo-V2.5"
                        : "Paid · MiMo-V2.5-TTS"
                      : generatedTrack.provider === "opensource"
                        ? isZh
                          ? "免费 · 开源 TTS"
                          : "Free · Open-Source TTS"
                        : t.studio.engineFree
                }`}
                subtitle={`${generatedTrack.charCount} ${t.studio.charsLabel} · #${generatedTrack.jobId.slice(
                  0,
                  8
                )}`}
                cacheHit={generatedTrack.cacheHit}
                creditsCharged={generatedTrack.creditsCharged}
                downloadFileName={`voxora-${generatedTrack.voiceId}-${generatedTrack.jobId.slice(
                  0,
                  8
                )}.${generatedTrack.jobId.startsWith("local-") ? "wav" : "mp3"}`}
                formatLabel={
                  generatedTrack.jobId.startsWith("local-")
                    ? generatedTrack.voiceId.startsWith("st3_")
                      ? "WAV · 44.1 kHz"
                      : "WAV · 24 kHz"
                    : "MP3 · 24 kHz"
                }
              />
              {/* Post-generation retention & signup conversion strip */}
              {!user ? (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-teal-200/80 bg-teal-50/75 px-3.5 py-2.5 text-xs text-teal-950">
                  <span>
                    {uiLocale === "zh"
                      ? "满意这段语音？免费注册即可解锁云端 30 次/天 Chirp 3: HD + 100 情感模型试用积分，并云端保存历史记录。"
                      : uiLocale === "ko"
                        ? "마음에 드셨나요? 무료 가입 시 클라우드 일 30회 + 100 체험 크레딧과 기록 저장을 무료로 드립니다."
                        : uiLocale === "ja"
                          ? "気に入りましたか？無料登録でクラウド30回/日＋100体験クレジットと履歴保存が使えます。"
                          : "Like the result? Sign up free to unlock 30/day cloud Chirp 3: HD + 100 trial credits & saved audio history."}
                  </span>
                  <button
                    type="button"
                    onClick={() => openAuthModal("register", "/")}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#0e1b1a] px-3 py-1.5 text-[11px] font-semibold text-white transition-colors hover:bg-teal-900 cursor-pointer"
                  >
                    {uiLocale === "zh"
                      ? "免费注册领 100 积分"
                      : uiLocale === "ko"
                        ? "무료 가입 (100 크레딧)"
                        : uiLocale === "ja"
                          ? "無料登録 (100クレジット)"
                          : "Sign Up Free (+100 Credits)"}
                  </button>
                </div>
              ) : (
                !generatedTrack.jobId.startsWith("local-") && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#e3e7e2] bg-[#f8faf8] px-3.5 py-2 text-xs text-[#4f5b58]">
                    <span>
                      {uiLocale === "zh"
                        ? "已自动保存到云端历史记录，随时可回听与重新下载。"
                        : uiLocale === "ko"
                          ? "클라우드 기록에 자동 저장되어 언제든 다시 들을 수 있습니다."
                          : uiLocale === "ja"
                            ? "クラウド履歴に自動保存されました。いつでも再ダウンロードできます。"
                            : "Saved to your cloud history—replay or re-download anytime."}
                    </span>
                    <Link
                      href="/history"
                      className="font-semibold text-teal-800 hover:underline underline-offset-2"
                    >
                      {uiLocale === "zh"
                        ? "查看历史记录 →"
                        : uiLocale === "ko"
                          ? "기록 보기 →"
                          : uiLocale === "ja"
                            ? "履歴を見る →"
                            : "View History →"}
                    </Link>
                  </div>
                )
              )}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#e3e7e2] bg-white/85 px-3.5 py-2 text-xs text-[#55615e]">
                <span className="flex items-center gap-1.5">
                  <MessageSquareHeart className="h-3.5 w-3.5 text-teal-700" />
                  {uiLocale === "zh"
                    ? "本次生成体验如何？有想要的语种、音色或功能吗？"
                    : uiLocale === "ko"
                      ? "방금 생성한 음성은 어떠셨나요? 원하는 언어·기능이 있나요?"
                      : uiLocale === "ja"
                        ? "生成された音声はいかがでしたか？ご要望をお聞かせください"
                        : uiLocale === "es"
                          ? "¿Qué te pareció el audio? ¿Necesitas alguna voz o función?"
                          : uiLocale === "fr"
                            ? "Comment trouvez-vous cet audio ? Une voix ou fonction souhaitée ?"
                            : uiLocale === "de"
                              ? "Wie klang das Audio? Fehlt eine Stimme oder Funktion?"
                              : "How did this sound? Missing a voice, language, or feature?"}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setFeedbackContext({
                      provider: generatedTrack.jobId.startsWith("local-")
                        ? selectedVoice.browserEngine === "supertonic"
                          ? "supertonic-3"
                          : "kokoro-local"
                        : generatedTrack.provider,
                      voiceId: generatedTrack.voiceId,
                      voiceName: generatedTrack.voiceName,
                      charCount: generatedTrack.charCount,
                      isBrowserLocal: generatedTrack.jobId.startsWith("local-"),
                    });
                    setFeedbackModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-teal-700/25 bg-teal-50/80 px-2.5 py-1 text-[11px] font-semibold text-teal-900 transition-colors hover:bg-teal-100 cursor-pointer"
                >
                  {uiLocale === "zh"
                    ? "填写体验与需求反馈"
                    : uiLocale === "ko"
                      ? "피드백 및 기능 요청"
                      : uiLocale === "ja"
                        ? "フィードバックを送る"
                        : uiLocale === "es"
                          ? "Enviar comentarios"
                          : uiLocale === "fr"
                            ? "Donner mon avis"
                            : uiLocale === "de"
                              ? "Feedback geben"
                              : "Share Feedback"}
                </button>
              </div>
            </div>
          ) : (
            <div
              className={cn(
                "rounded-2xl p-5 text-white transition-all",
                isPaidProvider ? "studio-console-pro" : "studio-console"
              )}
            >
              <div className="mb-3 flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.12em] text-white/65">
                <span className="inline-flex items-center gap-2">
                  <span
                    className={cn(
                      "h-1.5 w-1.5 rounded-full transition-colors",
                      previewingVoiceId
                        ? isPaidProvider
                          ? "bg-amber-400"
                          : "bg-teal-400"
                        : "bg-white/40"
                    )}
                  />
                  {previewingVoiceId
                    ? isZh
                      ? "VOICE MONITOR · 试听中"
                      : "VOICE MONITOR · PREVIEWING"
                    : isZh
                      ? "ACOUSTIC MONITOR · 待命"
                      : "ACOUSTIC MONITOR · STANDBY"}
                </span>
                <span>{selectedVoice.engine} · 24 kHz</span>
              </div>

              <div className="h-14 w-full overflow-hidden rounded-xl bg-black/30 ring-1 ring-white/[0.06]">
                <AcousticWaveCanvas
                  mode={previewingVoiceId ? "active" : "idle"}
                  accent={isPaidProvider ? "amber" : "teal"}
                  activityPulse={text.length}
                />
              </div>

              <div className="mt-3 flex flex-col gap-0.5 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs font-medium text-white/90">
                  {t.studio.emptyPlayerTitle}
                </p>
                <p className="text-[11px] text-white/65">
                  {t.studio.emptyPlayerDesc}
                </p>
              </div>
            </div>
          )}
        </section>

        {/* RIGHT COLUMN: Precision Voice & Character Library */}
        <aside
          aria-label={t.studio.voiceLibrary}
          className="flex flex-col gap-6 lg:col-span-5"
        >
          <div className="studio-surface rounded-2xl p-5">
            <Tabs value={activeTab} onValueChange={handleTabChange}>
              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="flex items-baseline gap-1.5 text-sm font-semibold tracking-[-0.01em] text-[#0e1413]">
                    <span>{t.studio.voiceLibrary}</span>
                    <span className="font-mono text-xs font-normal tabular-nums text-[#818c89]">
                      {filteredVoices.length}
                    </span>
                  </h2>

                  {/* Segmented Gender Filter */}
                  <div className="flex items-center gap-0.5 rounded-lg border border-[#e3e6e2] bg-[#eef1ee] p-0.5 text-[11px]">
                    {genderFilterOptions.map((opt) => (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => setGenderFilter(opt.key)}
                        className={cn(
                          "rounded-md px-2 py-0.5 font-medium transition-all duration-150 cursor-pointer",
                          genderFilter === opt.key
                            ? "bg-white text-[#0e1413] shadow-2xs"
                            : "text-[#616d6a] hover:text-[#0e1413]"
                        )}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Free vs Paid Model Tabs (Free / MiMo / BreezeBlue) */}
                <TabsList className="grid w-full grid-cols-3">
                  <TabsTrigger
                    value="free"
                    id="tab-free-voices"
                    className="px-1.5 text-xs"
                  >
                    {isZh ? "免费版" : "Free"}
                    <span className="font-mono text-[10px] tabular-nums text-[#7a8683]">
                      ({freeVoicesCount})
                    </span>
                  </TabsTrigger>
                  <TabsTrigger
                    value="mimo"
                    id="tab-mimo-voices"
                    className="px-1.5 text-xs"
                  >
                    <Sparkles className="h-3 w-3 shrink-0 text-amber-600" />
                    {isZh ? "收费·MiMo" : "Paid·MiMo"}
                    <span className="font-mono text-[10px] tabular-nums text-[#7a8683]">
                      ({mimoVoices.length})
                    </span>
                  </TabsTrigger>
                  <TabsTrigger
                    value="breeze"
                    id="tab-pro-voices"
                    className="px-1.5 text-xs"
                  >
                    <Sparkles className="h-3 w-3 shrink-0 text-amber-600" />
                    {t.studio.tabProVoices}
                    <span className="font-mono text-[10px] tabular-nums text-[#7a8683]">
                      ({proVoices.length})
                    </span>
                  </TabsTrigger>
                </TabsList>

                {/* Free Sub-Channel Switcher: Free Basic vs Free Massive vs Browser Local */}
                {activeTab === "free" && (
                  <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-[#dfe5e2] bg-[#f1f5f3] p-1">
                    <button
                      type="button"
                      onClick={() => handleFreeChannelChange("basic")}
                      className={cn(
                        "flex flex-col items-start rounded-lg px-2 py-2 text-left transition-all duration-200 cursor-pointer",
                        freeChannel === "basic"
                          ? "bg-white text-[#0e1413] shadow-[0_1px_4px_rgba(14,20,19,0.08)]"
                          : "text-[#586461] hover:bg-white/60 hover:text-[#0e1413]"
                      )}
                    >
                      <span className="flex w-full items-center justify-between text-[11px] font-semibold">
                        <span>{isZh ? "免费基础版" : "Free Basic"}</span>
                        <span className="font-mono text-[10px] tabular-nums text-teal-700">
                          {freeBasicVoices.length}
                        </span>
                      </span>
                      <span className="mt-0.5 font-mono text-[9.5px] leading-tight text-[#74807d]">
                        {isZh ? "Chirp 3 / 500字" : "Chirp 3 · 500c"}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleFreeChannelChange("massive")}
                      className={cn(
                        "flex flex-col items-start rounded-lg px-2 py-2 text-left transition-all duration-200 cursor-pointer",
                        freeChannel === "massive"
                          ? "bg-white text-[#0e1413] shadow-[0_1px_4px_rgba(14,20,19,0.08)]"
                          : "text-[#586461] hover:bg-white/60 hover:text-[#0e1413]"
                      )}
                    >
                      <span className="flex w-full items-center justify-between text-[11px] font-semibold">
                        <span>{isZh ? "免费海量版" : "Free Massive"}</span>
                        <span className="font-mono text-[10px] tabular-nums text-teal-700">
                          {freeMassiveVoices.length}
                        </span>
                      </span>
                      <span className="mt-0.5 font-mono text-[9.5px] leading-tight text-[#74807d]">
                        {isZh ? "WaveNet / 800字" : "WaveNet · 800c"}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleFreeChannelChange("local")}
                      className={cn(
                        "flex flex-col items-start rounded-lg px-2 py-2 text-left transition-all duration-200 cursor-pointer",
                        freeChannel === "local"
                          ? "bg-white text-[#0e1413] shadow-[0_1px_4px_rgba(14,20,19,0.08)]"
                          : "text-[#586461] hover:bg-white/60 hover:text-[#0e1413]"
                      )}
                    >
                      <span className="flex w-full items-center justify-between text-[11px] font-semibold">
                        <span>{isZh ? "本地免费版" : "Local Free"}</span>
                        <span className="font-mono text-[10px] tabular-nums text-sky-700">
                          {freeLocalVoices.length}
                        </span>
                      </span>
                      <span className="mt-0.5 font-mono text-[9.5px] leading-tight text-[#74807d]">
                        {isZh ? "ONNX · 3000字" : "ONNX · 3000c"}
                      </span>
                    </button>
                  </div>
                )}

                {/* Recessed Search Input */}
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#85918e]" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={
                      isZh
                        ? "搜索音色名、模型、场景（如：Chirp、Supertonic、Kokoro、韩语）..."
                        : "Search voice, model, style (e.g., Chirp, Supertonic, Kokoro)..."
                    }
                    className="w-full rounded-xl border border-[#e0e4e0] bg-[#f6f8f6] py-2 pl-8.5 pr-8 text-xs text-[#0e1413] placeholder:text-[#8f9b98] transition-all focus:border-teal-700/75 focus:bg-white focus:outline-none focus:ring-3 focus:ring-teal-700/10"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery("")}
                      aria-label="Clear search"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#85918e] transition-colors hover:text-[#0e1413] cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                {/* Multilingual Filter Pills */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {langFilterOptions.map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => setLanguageFilter(opt.key)}
                      className={cn(
                        "rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-all duration-150 cursor-pointer",
                        languageFilter === opt.key
                          ? "border-[#0e1b1a] bg-[#0e1b1a] text-white shadow-2xs"
                          : "border-[#dfe3de] bg-white text-[#576360] hover:border-[#c6cdc7] hover:text-[#0e1413]"
                      )}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {previewError && (
                <div className="mt-3 flex items-start justify-between gap-2 rounded-xl border border-red-200 bg-red-50/90 px-3 py-2 text-xs text-red-800">
                  <div className="flex items-start gap-1.5">
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>{previewError}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPreviewError(null)}
                    aria-label="Dismiss preview error"
                    className="shrink-0 text-red-500 hover:text-red-800 cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

              <TabsContent value="free" className="mt-3.5">
                <VoiceList
                  voices={filteredVoices}
                  selectedVoiceId={selectedVoice.id}
                  previewingVoiceId={previewingVoiceId}
                  previewLoadingVoiceId={previewLoadingVoiceId}
                  onSelect={handleSelectAndPreviewVoice}
                  onPreview={handleSelectAndPreviewVoice}
                  emptyLabel={t.studio.noVoicesMatch}
                  playLabel={t.studio.playPreview}
                  stopLabel={t.studio.stopPreview}
                  isZh={isZh}
                />
              </TabsContent>

              <TabsContent value="mimo" className="mt-3.5">
                <VoiceList
                  voices={filteredVoices}
                  selectedVoiceId={selectedVoice.id}
                  previewingVoiceId={previewingVoiceId}
                  previewLoadingVoiceId={previewLoadingVoiceId}
                  onSelect={handleSelectAndPreviewVoice}
                  onPreview={handleSelectAndPreviewVoice}
                  emptyLabel={t.studio.noVoicesMatch}
                  playLabel={t.studio.playPreview}
                  stopLabel={t.studio.stopPreview}
                  isZh={isZh}
                />
              </TabsContent>

              <TabsContent value="breeze" className="mt-3.5">
                <VoiceList
                  voices={filteredVoices}
                  selectedVoiceId={selectedVoice.id}
                  previewingVoiceId={previewingVoiceId}
                  previewLoadingVoiceId={previewLoadingVoiceId}
                  onSelect={handleSelectAndPreviewVoice}
                  onPreview={handleSelectAndPreviewVoice}
                  emptyLabel={t.studio.noVoicesMatch}
                  playLabel={t.studio.playPreview}
                  stopLabel={t.studio.stopPreview}
                  isZh={isZh}
                />
              </TabsContent>
            </Tabs>
          </div>
        </aside>
      </div>

      <UsabilityFeedbackModal
        open={feedbackModalOpen}
        onOpenChange={handleFeedbackModalOpenChange}
        context={feedbackContext}
        defaultEmail={profile?.email ?? user?.email ?? null}
        onSubmitted={handleFeedbackSubmitted}
        onDismissForever={handleFeedbackDismissForever}
      />
    </div>
  );
}

function VoiceList({
  voices,
  selectedVoiceId,
  previewingVoiceId,
  previewLoadingVoiceId,
  onSelect,
  onPreview,
  emptyLabel,
  playLabel,
  stopLabel,
  isZh,
}: {
  voices: VoiceOption[];
  selectedVoiceId: string;
  previewingVoiceId: string | null;
  previewLoadingVoiceId: string | null;
  onSelect: (voice: VoiceOption) => void;
  onPreview: (voice: VoiceOption) => void;
  emptyLabel: string;
  playLabel: string;
  stopLabel: string;
  isZh: boolean;
}) {
  if (voices.length === 0) {
    return (
      <p className="py-10 text-center text-xs text-[#6f7b78]">{emptyLabel}</p>
    );
  }

  return (
    <div className="voxora-scrollbar flex max-h-[560px] flex-col gap-2 overflow-y-auto pr-1">
      {voices.map((voice) => {
        const isSelected = voice.id === selectedVoiceId;
        const isPreviewing = previewingVoiceId === voice.id;
        const isLoadingPreview = previewLoadingVoiceId === voice.id;
        const isPro = !isFreeProvider(voice.provider);

        const displayName = isZh && voice.nameZh ? voice.nameZh : voice.name;
        const displayLang =
          isZh && voice.languageLabelZh
            ? voice.languageLabelZh
            : voice.languageLabel;
        const displayDesc =
          isZh && voice.descriptionZh ? voice.descriptionZh : voice.description;
        const displayTags =
          isZh && voice.tagsZh?.length ? voice.tagsZh : voice.tags;
        const displayGender = isZh
          ? voice.gender === "Female"
            ? "女声"
            : voice.gender === "Male"
              ? "男声"
              : "中性"
          : voice.gender;

        // Deterministic 5-bar timbre signature per voice
        let seed = 7;
        for (let i = 0; i < voice.id.length; i++) {
          seed = (seed * 31 + voice.id.charCodeAt(i)) % 997;
        }
        const timbreBars = [0, 1, 2, 3, 4].map((idx) => {
          const v = ((seed * (idx + 3) + idx * 37) % 62) + 34;
          return Math.round((v / 100) * 12);
        });

        return (
          <div
            key={voice.id}
            role="button"
            tabIndex={0}
            onClick={() => onSelect(voice)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onSelect(voice);
              }
            }}
            className={cn(
              "group relative flex items-start justify-between gap-3 rounded-xl border p-3.5 text-left transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer",
              isSelected
                ? isPro
                  ? "border-[#e5d8c5] bg-[#fcf9f3] shadow-[0_2px_10px_-6px_rgba(180,83,9,0.2)]"
                  : "border-[#cde0dc] bg-[#f4faf8] shadow-[0_2px_10px_-6px_rgba(15,118,110,0.2)]"
                : "border-[#e6e9e5] bg-white hover:-translate-y-[1px] hover:border-[#cfd5cf] hover:bg-[#fafbfa] hover:shadow-[0_6px_18px_-12px_rgba(14,20,19,0.16)]"
            )}
          >
            {/* Precision Left Active Indicator Pill */}
            {isSelected && (
              <span
                aria-hidden="true"
                className={cn(
                  "absolute left-0 top-3 bottom-3 w-[3px] rounded-r-full",
                  isPro ? "bg-amber-600" : "bg-teal-700"
                )}
              />
            )}

            <div className="min-w-0 flex-1 pl-0.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-sm font-semibold tracking-[-0.01em] text-[#0e1413]">
                  {displayName}
                </span>
                {isSelected && (
                  <span
                    className={cn(
                      "inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-semibold",
                      isPro
                        ? "bg-amber-100/90 text-amber-900"
                        : "bg-teal-100/90 text-teal-900"
                    )}
                  >
                    <Check className="h-2.5 w-2.5" />
                    {isZh ? "已选中" : "Selected"}
                  </span>
                )}
                {/* Acoustic timbre signature (animates fluidly while previewing) */}
                <span
                  aria-hidden="true"
                  className="ml-0.5 inline-flex h-3.5 items-center gap-[1.5px]"
                >
                  {timbreBars.map((px, i) => (
                    <span
                      key={i}
                      style={{
                        height: `${px}px`,
                        animationDelay: isPreviewing ? `${i * 0.11}s` : undefined,
                      }}
                      className={cn(
                        "w-[2px] rounded-full transition-colors duration-200",
                        isPreviewing
                          ? isPro
                            ? "voxora-eq-bar bg-amber-600"
                            : "voxora-eq-bar bg-teal-600"
                          : isSelected
                            ? isPro
                              ? "bg-amber-600/75"
                              : "bg-teal-700/75"
                            : "bg-[#cfd5d0] group-hover:bg-[#9aa6a2]"
                      )}
                    />
                  ))}
                </span>
              </div>

              <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-[#6d7976]">
                <span>{displayLang}</span>
                <span className="text-[#c5ccc8]">·</span>
                <span>{displayGender}</span>
                <span className="text-[#c5ccc8]">·</span>
                <span className="font-mono text-[10.5px] text-[#55615e]">
                  {voice.engine}
                </span>
              </div>

              <p className="mt-1.5 text-xs leading-relaxed text-[#576360]">
                {displayDesc}
              </p>

              <div className="mt-2 flex flex-wrap gap-1">
                {displayTags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-md bg-[#eff2ef] px-1.5 py-0.5 text-[10px] font-medium text-[#525e5b]"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>

            <div className="relative shrink-0">
              {isPreviewing && (
                <span
                  aria-hidden="true"
                  className={cn(
                    "voxora-sonic-ring pointer-events-none absolute inset-0 rounded-full border",
                    isPro ? "border-amber-600/60" : "border-teal-600/60"
                  )}
                />
              )}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onPreview(voice);
                }}
                aria-label={
                  isLoadingPreview
                    ? isZh
                      ? "正在加载真实音色试听..."
                      : "Loading voice preview..."
                    : isPreviewing
                      ? stopLabel
                      : playLabel
                }
                title={
                  isLoadingPreview
                    ? isZh
                      ? "正在生成并缓存真实音色试听..."
                      : "Loading real voice preview..."
                    : isPreviewing
                      ? stopLabel
                      : playLabel
                }
                className={cn(
                  "relative flex h-9 w-9 items-center justify-center rounded-full border transition-all duration-200 active:scale-95 cursor-pointer",
                  isPreviewing || isLoadingPreview
                    ? isPro
                      ? "border-amber-700 bg-amber-700 text-white shadow-xs"
                      : "border-[#0e1b1a] bg-[#0e1b1a] text-teal-300 shadow-xs"
                    : "border-[#e0e4e0] bg-[#f7f9f7] text-[#3a4643] hover:border-[#0e1b1a] hover:bg-[#0e1b1a] hover:text-white"
                )}
              >
                {isLoadingPreview ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : isPreviewing ? (
                  <Square className="h-3.5 w-3.5 fill-current" />
                ) : (
                  <Play className="h-3.5 w-3.5 translate-x-[1px] fill-current" />
                )}
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
