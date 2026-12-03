"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Check,
  Coins,
  Eraser,
  Gift,
  Languages,
  Loader2,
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
  stripInlineAudioTags,
  VOICE_CATALOG,
} from "@/lib/tts/voices";
import type { TTSProviderName } from "@/types/database";
import { cn } from "@/lib/utils";
import { AudioPlayer } from "./AudioPlayer";
import { useAuth } from "./AuthProvider";
import { useLanguage } from "./LanguageProvider";
import { TurnstileWidget } from "./TurnstileWidget";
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

export function StudioWorkspace() {
  const { user, profile, openAuthModal, updateCreditsBalance } = useAuth();
  const { locale, t } = useLanguage();
  const isZh = locale === "zh";
  const isStaticPreview = process.env.NEXT_PUBLIC_STATIC_PREVIEW === "true";

  const [allVoices, setAllVoices] = useState<VoiceOption[]>(VOICE_CATALOG);
  const [activeTab, setActiveTab] = useState<StudioTab>("free");
  const [freeChannel, setFreeChannel] = useState<FreeTierChannel>("basic");
  const [selectedVoice, setSelectedVoice] = useState<VoiceOption>(
    VOICE_CATALOG.find(
      (v) => v.provider === "google" && getVoiceFreeChannel(v) === "basic"
    ) ?? VOICE_CATALOG[0]
  );
  const [languageFilter, setLanguageFilter] = useState<LangFilter>("all");
  const [genderFilter, setGenderFilter] = useState<GenderFilter>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");

  const [text, setText] = useState<string>(
    (
      VOICE_CATALOG.find(
        (v) => v.provider === "google" && getVoiceFreeChannel(v) === "basic"
      ) ?? VOICE_CATALOG[0]
    ).sampleText
  );
  const [speakingRate, setSpeakingRate] = useState<number>(1.0);
  const [instructions, setInstructions] = useState<string>("");

  const [turnstileToken, setTurnstileToken] = useState<string>("");
  const [turnstileResetKey, setTurnstileResetKey] = useState<number>(0);

  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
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
  const freeVoicesCount = freeBasicVoices.length + freeMassiveVoices.length;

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
      nextChannel === "basic" ? freeBasicVoices : freeMassiveVoices;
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
        await audio.play();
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
            ? selectedFreeChannel === "massive"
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

    if (isPaidProvider && !user) {
      openAuthModal("register", "/");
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

    setIsGenerating(true);

    try {
      const response = await fetch("/api/tts/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text,
          voiceId: selectedVoice.id,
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

      const data = await response.json();

      if (!response.ok) {
        setErrorMessage(data.error || t.studio.errors.generateFailed);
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

      if (typeof data.remainingBalance === "number") {
        updateCreditsBalance(data.remainingBalance);
      }
    } catch {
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
        { key: "eu", label: "法/德/西" },
      ]
    : [
        { key: "all", label: "All" },
        { key: "zh", label: "Chinese" },
        { key: "en", label: "English" },
        { key: "ja", label: "Japanese" },
        { key: "ko", label: "Korean" },
        { key: "eu", label: "EU" },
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
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Studio Heading */}
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-950 sm:text-3xl">
            {t.studio.title}
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-stone-600">
            {t.studio.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500">
          {/* Minimalist Live Acoustic Signal Indicator */}
          <span
            aria-live="polite"
            className={cn(
              "inline-flex items-center gap-2 rounded-lg border px-2.5 py-1 font-mono text-[11px] transition-colors",
              isGenerating || previewingVoiceId
                ? "border-teal-300/90 bg-teal-50/80 text-teal-900"
                : "border-stone-200 bg-white text-stone-600"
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
                      ? "voxora-eq-bar bg-teal-600"
                      : "voxora-eq-bar-idle bg-teal-700/60"
                  )}
                />
              ))}
            </span>
            <span>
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

          <span className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-2.5 py-1">
            <span className="h-2 w-2 rounded-full bg-teal-600" />
            {t.studio.freeChip}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-2.5 py-1">
            <span className="h-2 w-2 rounded-full bg-amber-600" />
            {t.studio.proChip}
          </span>
        </div>
      </div>

      {/* Lead-Gen Free Plan Banner (visible to signed-out visitors) */}
      {!user && (
        <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-teal-200/90 bg-teal-50/60 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-800 text-white shadow-2xs">
              <Gift className="h-4 w-4" />
            </span>
            <div>
              <p className="text-sm font-semibold text-stone-950">
                {t.studio.leadBannerTitle}
              </p>
              <p className="mt-0.5 text-xs text-stone-600">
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
            >
              {t.studio.leadBannerCta}
            </Button>
          </div>
        </div>
      )}

      {/* Main Two-Column Workspace */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* LEFT COLUMN: Text Editor, Estimator, Controls & Audio Player */}
        <section
          aria-label="Text-to-speech script editor"
          className="flex flex-col gap-5 lg:col-span-7"
        >
          <div className="studio-surface rounded-2xl p-5 sm:p-6">
            {/* Active Voice Header */}
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-stone-200/80 pb-3.5">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant={isPaidProvider ? "pro" : "free"}>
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
                <span className="text-sm font-semibold text-stone-900">
                  {selectedVoiceDisplayName}
                </span>
                <span className="hidden sm:inline text-xs text-stone-500">
                  · {selectedVoiceLangLabel}
                </span>
              </div>

              <div className="flex items-center gap-1.5">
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
              <div className="mb-3.5 space-y-2.5">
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
                        <span className="mr-1 text-xs font-medium text-stone-500">
                          {t.studio.audioTagsLabel}
                        </span>
                        {activePresets.map((preset) => (
                          <button
                            key={preset.tag}
                            type="button"
                            onClick={() => handleInsertAudioTag(preset.tag)}
                            className="rounded-md border border-amber-200/90 bg-amber-50/70 px-2 py-0.5 font-mono text-[11px] font-medium text-amber-900 transition-colors hover:bg-amber-100 cursor-pointer"
                          >
                            {t.studio.audioTags[preset.tag] ?? preset.tag}
                          </button>
                        ))}
                      </div>
                      <p className="text-[11px] leading-snug text-stone-500">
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
                    className="mb-1 flex items-center gap-1.5 text-xs font-medium text-stone-600"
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
                    className="w-full rounded-lg border border-stone-200 bg-stone-50/70 px-3 py-2 text-xs text-stone-900 placeholder:text-stone-400 focus:border-amber-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-600/15"
                  />
                </div>
              </div>
            )}

            {/* Script Textarea */}
            <label htmlFor="tts-script-input" className="sr-only">
              Text to convert to speech
            </label>
            <textarea
              id="tts-script-input"
              ref={textareaRef}
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={7}
              placeholder={
                isPaidProvider
                  ? t.studio.placeholderPro
                  : t.studio.placeholderFree
              }
              className={cn(
                "w-full resize-y rounded-xl border bg-stone-50/50 p-4 text-[15px] leading-relaxed text-stone-950 placeholder:text-stone-400 transition-colors focus:bg-white focus:outline-none focus:ring-2",
                isOverLimit
                  ? "border-red-400 focus:border-red-500 focus:ring-red-500/15"
                  : isPaidProvider
                    ? "border-stone-200 focus:border-amber-600 focus:ring-amber-600/15"
                    : "border-stone-200 focus:border-teal-700 focus:ring-teal-700/15"
              )}
            />

            {/* Smart Language Detection + One-Click Same-Style Voice Switch (Free Google / Open-Source models) */}
            {!isPaidProvider &&
              detectedLang &&
              suggestedVoice &&
              mismatchKey &&
              dismissedMismatchKey !== mismatchKey && (
                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-teal-200 bg-teal-50/70 px-3.5 py-2.5 text-xs text-teal-950">
                  <div className="flex items-center gap-2 min-w-0">
                    <Languages className="h-4 w-4 shrink-0 text-teal-800" />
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
                      className="rounded-md border border-teal-300 bg-white px-2 py-1 text-[11px] font-medium text-teal-900 transition-colors hover:bg-teal-100 cursor-pointer"
                    >
                      {isZh ? "开启自动匹配" : "Auto-Match"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setDismissedMismatchKey(mismatchKey)}
                      aria-label={isZh ? "忽略提示" : "Dismiss"}
                      className="rounded-md p-1 text-teal-700 hover:bg-teal-100 cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )}

            {!isPaidProvider && autoMatchVoice && (
              <div className="mt-2 flex items-center justify-between gap-2 rounded-lg border border-stone-200/80 bg-white px-3 py-1.5 text-[11px] text-stone-600">
                <span className="inline-flex items-center gap-1.5">
                  <Languages className="h-3.5 w-3.5 text-teal-700" />
                  {isZh
                    ? "已开启「自动识语种切换同风格音色」"
                    : "Auto-matching same-style voice to detected input language"}
                </span>
                <button
                  type="button"
                  onClick={() => setAutoMatchVoice(false)}
                  className="font-medium text-stone-500 underline underline-offset-2 hover:text-stone-900 cursor-pointer"
                >
                  {isZh ? "关闭" : "Turn off"}
                </button>
              </div>
            )}

            {/* Live Character Counter & Real-Time Credit Cost Estimator */}
            <div className="mt-3 rounded-xl border border-stone-200/80 bg-stone-50/90 px-3.5 py-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 font-mono">
                  <span
                    className={cn(
                      "font-semibold",
                      isOverLimit ? "text-red-600" : "text-stone-900"
                    )}
                  >
                    {costEstimate.charCount.toLocaleString()}
                  </span>
                  <span className="text-stone-400">/</span>
                  <span className="text-stone-600">
                    {maxChars.toLocaleString()} {t.studio.charsLabel}
                  </span>
                  {isPaidProvider && costEstimate.charCount > 0 && (
                    <span className="hidden sm:inline text-stone-500">
                      {t.studio.unitsFormula(
                        costEstimate.cjkCount,
                        costEstimate.otherCount,
                        costEstimate.billableUnits
                      )}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5 font-mono">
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

              {/* Character progress bar */}
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-stone-200/80">
                <div
                  style={{
                    width: `${Math.min(
                      100,
                      (costEstimate.charCount / maxChars) * 100
                    )}%`,
                  }}
                  className={cn(
                    "h-full rounded-full transition-all duration-150",
                    isOverLimit
                      ? "bg-red-500"
                      : isPaidProvider
                        ? "bg-amber-600"
                        : "bg-teal-700"
                  )}
                />
              </div>

              {isPaidProvider && (
                <p className="mt-1.5 text-[11px] text-stone-500">
                  {t.studio.breezeBillingHintPrefix}
                  <strong className="font-medium text-stone-700">
                    {t.studio.breezeBillingHintZero}
                  </strong>
                  .
                </p>
              )}
            </div>

            {/* Speaking Rate Slider */}
            <div className="mt-4 flex items-center gap-4 rounded-xl border border-stone-200/70 bg-white px-4 py-3">
              <div className="flex items-center gap-2 text-xs font-medium text-stone-700 shrink-0">
                <SlidersHorizontal className="h-3.5 w-3.5 text-stone-500" />
                <span>{t.studio.speakingSpeed}</span>
              </div>
              <Slider
                value={[speakingRate]}
                min={0.75}
                max={1.5}
                step={0.05}
                onValueChange={([val]) => setSpeakingRate(val)}
                aria-label={t.studio.speakingSpeed}
              />
              <span className="w-12 text-right font-mono text-xs font-semibold text-stone-800">
                {speakingRate.toFixed(2)}x
              </span>
            </div>

            {/* Cloudflare Turnstile (Required for all Free Tier requests) */}
            {!isPaidProvider && (
              <div className="mt-4">
                <TurnstileWidget
                  onVerify={(token) => setTurnstileToken(token)}
                  onExpire={() => setTurnstileToken("")}
                  resetKey={turnstileResetKey}
                />
              </div>
            )}

            {/* Error Alert */}
            {errorMessage && (
              <div
                role="alert"
                className="mt-4 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-xs text-red-800"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                <div className="flex-1">
                  <p>{errorMessage}</p>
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

            {/* Primary Generate Action */}
            <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="text-xs text-stone-500">
                {isPaidProvider && !user ? (
                  <span>
                    {t.studio.signInTrialHintPrefix}
                    <strong className="font-semibold text-stone-800">
                      {t.studio.signInTrialHintStrong}
                    </strong>
                    .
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
                className="w-full sm:w-auto sm:min-w-[195px]"
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    {t.studio.synthesizing}
                  </>
                ) : isPaidProvider && !user && !isStaticPreview ? (
                  t.studio.signInToGenerate
                ) : isPaidProvider ? (
                  <>
                    <Sparkles className="h-4 w-4" />
                    {t.studio.generatePro(costEstimate.credits)}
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
                  isZh ? (
                    "当月免费额度已用完"
                  ) : (
                    "Monthly Free Quota Reached"
                  )
                ) : (
                  t.studio.generateFree
                )}
              </Button>
            </div>
          </div>

          {/* Integrated HTML5 Audio Player / Synthesis Acoustic Feedback */}
          {isGenerating ? (
            <div className="studio-surface rounded-2xl px-6 py-5">
              <div className="flex flex-col items-center justify-center gap-3 text-center">
                <div
                  aria-hidden="true"
                  className="flex h-10 items-center justify-center gap-1"
                >
                  {[26, 52, 78, 44, 96, 68, 100, 82, 54, 92, 64, 88, 46, 70, 42, 24].map(
                    (h, i) => (
                      <span
                        key={i}
                        style={{
                          height: `${Math.round((h / 100) * 34)}px`,
                          animationDelay: `${(i % 7) * 0.11}s`,
                        }}
                        className={cn(
                          "voxora-eq-bar w-[3px] rounded-full",
                          isPaidProvider ? "bg-amber-600" : "bg-teal-700"
                        )}
                      />
                    )
                  )}
                </div>
                <div>
                  <p className="text-sm font-semibold text-stone-900">
                    {isZh
                      ? `正在为「${selectedVoiceDisplayName}」声学合成语音...`
                      : `Synthesizing acoustic waveform for "${selectedVoiceDisplayName}"...`}
                  </p>
                  <p className="mt-0.5 font-mono text-[11px] text-stone-500">
                    {selectedVoice.engine} · MP3 · 24 kHz
                  </p>
                </div>
              </div>
            </div>
          ) : generatedTrack ? (
            <div className="studio-surface rounded-2xl p-5">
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
                          ? "免费海量 · 开源 TTS"
                          : "Free Massive · Open-Source TTS"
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
                )}.mp3`}
              />
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-stone-300/80 bg-white/70 px-6 py-5 text-center">
              <div
                aria-hidden="true"
                className="mx-auto mb-2.5 flex h-6 items-center justify-center gap-[3px]"
              >
                {[28, 52, 74, 42, 92, 64, 100, 64, 92, 42, 74, 52, 28].map(
                  (h, i) => (
                    <span
                      key={i}
                      style={{ height: `${Math.round((h / 100) * 18)}px` }}
                      className="w-[2.5px] rounded-full bg-stone-300/85"
                    />
                  )
                )}
              </div>
              <p className="text-sm font-medium text-stone-700">
                {t.studio.emptyPlayerTitle}
              </p>
              <p className="mt-1 text-xs text-stone-500">
                {t.studio.emptyPlayerDesc}
              </p>
            </div>
          )}
        </section>

        {/* RIGHT COLUMN: Expanded Voice & Character Library + Compliant Sidebar AdSlot */}
        <aside
          aria-label={t.studio.voiceLibrary}
          className="flex flex-col gap-6 lg:col-span-5"
        >
          <div className="studio-surface rounded-2xl p-5">
            <Tabs value={activeTab} onValueChange={handleTabChange}>
              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-semibold text-stone-900">
                    {t.studio.voiceLibrary}
                    <span className="ml-1.5 font-mono text-xs font-normal text-stone-400">
                      ({filteredVoices.length})
                    </span>
                  </h2>

                  {/* Gender Filter */}
                  <div className="flex items-center gap-0.5 rounded-lg bg-stone-100 p-0.5 text-[11px]">
                    {genderFilterOptions.map((opt) => (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => setGenderFilter(opt.key)}
                        className={cn(
                          "rounded-md px-2 py-1 font-medium transition-colors cursor-pointer",
                          genderFilter === opt.key
                            ? "bg-white text-stone-950 shadow-2xs"
                            : "text-stone-600 hover:text-stone-900"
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
                    <span className="font-mono text-[10px] text-stone-500">
                      ({freeVoicesCount})
                    </span>
                  </TabsTrigger>
                  <TabsTrigger
                    value="mimo"
                    id="tab-mimo-voices"
                    className="px-1.5 text-xs"
                  >
                    <Sparkles className="h-3 w-3 text-amber-700 shrink-0" />
                    {isZh ? "收费·MiMo" : "Paid·MiMo"}
                    <span className="font-mono text-[10px] text-stone-500">
                      ({mimoVoices.length})
                    </span>
                  </TabsTrigger>
                  <TabsTrigger
                    value="breeze"
                    id="tab-pro-voices"
                    className="px-1.5 text-xs"
                  >
                    <Sparkles className="h-3 w-3 text-amber-700 shrink-0" />
                    {t.studio.tabProVoices}
                    <span className="font-mono text-[10px] text-stone-500">
                      ({proVoices.length})
                    </span>
                  </TabsTrigger>
                </TabsList>

                {/* Free Sub-Channel Switcher: Free Basic (Chirp 3 HD / Neural2) vs Free Massive (WaveNet / Open-Source TTS) */}
                {activeTab === "free" && (
                  <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-teal-200/80 bg-teal-50/40 p-1">
                    <button
                      type="button"
                      onClick={() => handleFreeChannelChange("basic")}
                      className={cn(
                        "flex flex-col items-start rounded-lg px-2.5 py-1.5 text-left transition-all cursor-pointer",
                        freeChannel === "basic"
                          ? "bg-white text-stone-950 shadow-2xs ring-1 ring-teal-700/25"
                          : "text-stone-600 hover:bg-white/60 hover:text-stone-900"
                      )}
                    >
                      <span className="flex w-full items-center justify-between text-[11px] font-semibold">
                        <span>{isZh ? "免费基础版" : "Free Basic"}</span>
                        <span className="font-mono text-[10px] text-teal-800">
                          ({freeBasicVoices.length})
                        </span>
                      </span>
                      <span className="mt-0.5 text-[10px] leading-tight text-stone-500">
                        {isZh
                          ? "Chirp 3 HD / Neural2 · 500字"
                          : "Chirp 3 HD / Neural2 · 500c"}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleFreeChannelChange("massive")}
                      className={cn(
                        "flex flex-col items-start rounded-lg px-2.5 py-1.5 text-left transition-all cursor-pointer",
                        freeChannel === "massive"
                          ? "bg-white text-stone-950 shadow-2xs ring-1 ring-teal-700/25"
                          : "text-stone-600 hover:bg-white/60 hover:text-stone-900"
                      )}
                    >
                      <span className="flex w-full items-center justify-between text-[11px] font-semibold">
                        <span>{isZh ? "免费海量版" : "Free Massive"}</span>
                        <span className="font-mono text-[10px] text-teal-800">
                          ({freeMassiveVoices.length})
                        </span>
                      </span>
                      <span className="mt-0.5 text-[10px] leading-tight text-stone-500">
                        {isZh
                          ? "WaveNet / 开源TTS · 800字"
                          : "WaveNet / Open-Src · 800c"}
                      </span>
                    </button>
                  </div>
                )}

                {/* Search Input */}
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-stone-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={
                      isZh
                        ? "搜索音色名、口音、场景（如：Chirp、Kokoro、冰糖、粤语）..."
                        : "Search voice, model, style (e.g., Chirp, Kokoro, MiMo)..."
                    }
                    className="w-full rounded-lg border border-stone-200 bg-stone-50/70 py-1.5 pl-8 pr-8 text-xs text-stone-900 placeholder:text-stone-400 focus:border-teal-700 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-700/15"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery("")}
                      aria-label="Clear search"
                      className="absolute right-2.5 top-2 text-stone-400 hover:text-stone-700 cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                {/* Multilingual Filter Pills */}
                <div className="flex flex-wrap items-center gap-1">
                  {langFilterOptions.map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => setLanguageFilter(opt.key)}
                      className={cn(
                        "rounded-md border px-2 py-0.5 text-[11px] font-medium transition-colors cursor-pointer",
                        languageFilter === opt.key
                          ? "border-stone-900 bg-stone-900 text-white"
                          : "border-stone-200 bg-white text-stone-600 hover:border-stone-300 hover:text-stone-900"
                      )}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {previewError && (
                <div className="mt-3 flex items-start justify-between gap-2 rounded-lg border border-red-200 bg-red-50/90 px-3 py-2 text-xs text-red-800">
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
      <p className="py-8 text-center text-xs text-stone-500">{emptyLabel}</p>
    );
  }

  return (
    <div className="flex max-h-[540px] flex-col gap-2.5 overflow-y-auto pr-1">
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

        // Subtle deterministic 5-bar timbre signature per voice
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
              "group flex items-start justify-between gap-3 rounded-xl border p-3.5 text-left transition-all cursor-pointer",
              isSelected
                ? isPro
                  ? "border-amber-700/60 bg-amber-50/45 shadow-2xs"
                  : "border-teal-800/60 bg-teal-50/45 shadow-2xs"
                : "border-stone-200/90 bg-white hover:border-stone-300 hover:bg-stone-50/70"
            )}
          >
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-sm font-semibold text-stone-950">
                  {displayName}
                </span>
                {isSelected && (
                  <span
                    className={cn(
                      "inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-semibold",
                      isPro
                        ? "bg-amber-100 text-amber-900"
                        : "bg-teal-100 text-teal-900"
                    )}
                  >
                    <Check className="h-2.5 w-2.5" />
                    {isZh ? "已选中" : "Selected"}
                  </span>
                )}
                {/* Subtle acoustic timbre signature (animates live while previewing) */}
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
                        "w-[2px] rounded-full transition-colors",
                        isPreviewing
                          ? isPro
                            ? "voxora-eq-bar bg-amber-600"
                            : "voxora-eq-bar bg-teal-600"
                          : isSelected
                            ? isPro
                              ? "bg-amber-600/70"
                              : "bg-teal-700/70"
                            : "bg-stone-300/90 group-hover:bg-stone-400/80"
                      )}
                    />
                  ))}
                </span>
              </div>

              <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-stone-500">
                <span>{displayLang}</span>
                <span>·</span>
                <span>{displayGender}</span>
                <span>·</span>
                <span className="font-mono text-stone-600">{voice.engine}</span>
              </div>

              <p className="mt-1.5 text-xs leading-relaxed text-stone-600">
                {displayDesc}
              </p>

              <div className="mt-2 flex flex-wrap gap-1">
                {displayTags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded bg-stone-100 px-1.5 py-0.5 text-[10px] font-medium text-stone-600"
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
                    isPro ? "border-amber-600/60" : "border-teal-700/60"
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
                  "relative flex h-9 w-9 items-center justify-center rounded-full border transition-colors cursor-pointer",
                  isPreviewing || isLoadingPreview
                    ? isPro
                      ? "border-amber-700 bg-amber-700 text-white"
                      : "border-teal-800 bg-teal-800 text-white"
                    : "border-stone-200 bg-stone-50 text-stone-700 hover:border-stone-300 hover:bg-stone-100"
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
