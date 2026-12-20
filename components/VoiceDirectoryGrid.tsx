"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, Loader2, Play, Search, Square } from "lucide-react";
import { trackEvent } from "./GoogleAnalytics";
import type { Locale } from "@/lib/i18n";
import { localizePath } from "@/lib/seo";
import {
  getModelLandingPage,
  getVoiceLanguagePage,
  getVoicesForLanguagePage,
  getVoicesForModelPage,
} from "@/lib/seo-pages";
import { synthesizeWithBrowserKokoro } from "@/lib/tts/browser-kokoro";
import { synthesizeWithBrowserSupertonic } from "@/lib/tts/browser-supertonic";
import {
  extractErrorMessageAndStack,
  reportClientError,
} from "@/lib/client-error-reporter";
import type { VoiceOption } from "@/lib/tts/types";
import { getVoiceFreeChannel } from "@/lib/tts/voices";
import { cn } from "@/lib/utils";

export type VoiceDirectoryLiveScope =
  | { type: "all" }
  | { type: "language"; slug: string }
  | { type: "model"; slug: string };

export function VoiceDirectoryGrid({
  voices,
  locale,
  searchable = false,
  liveScope,
}: {
  voices: VoiceOption[];
  locale: Locale;
  searchable?: boolean;
  liveScope?: VoiceDirectoryLiveScope;
}) {
  const isZh = locale === "zh";
  const isStaticPreview = process.env.NEXT_PUBLIC_STATIC_PREVIEW === "true";

  const [displayVoices, setDisplayVoices] = useState<VoiceOption[]>(voices);
  const [query, setQuery] = useState("");
  const [tierFilter, setTierFilter] = useState<"all" | "free" | "pro">("all");
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const blobCacheRef = useRef<Map<string, string>>(new Map());

  useEffect(() => {
    setDisplayVoices(voices);
  }, [voices]);

  const liveScopeType = liveScope?.type;
  const liveScopeSlug =
    liveScope && "slug" in liveScope ? liveScope.slug : undefined;

  useEffect(() => {
    if (isStaticPreview || !liveScopeType) return;
    let active = true;
    fetch("/api/voices")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { voices?: VoiceOption[] } | null) => {
        if (!active || !Array.isArray(data?.voices) || data.voices.length === 0) {
          return;
        }
        const liveVoices = data.voices;
        if (liveScopeType === "all") {
          setDisplayVoices(liveVoices);
        } else if (liveScopeType === "language" && liveScopeSlug) {
          const langPage = getVoiceLanguagePage(liveScopeSlug);
          if (langPage) {
            setDisplayVoices(getVoicesForLanguagePage(langPage, liveVoices));
          }
        } else if (liveScopeType === "model" && liveScopeSlug) {
          const modelPage = getModelLandingPage(liveScopeSlug);
          if (modelPage) {
            setDisplayVoices(getVoicesForModelPage(modelPage, liveVoices));
          }
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [isStaticPreview, liveScopeType, liveScopeSlug]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return displayVoices.filter((voice) => {
      if (tierFilter !== "all" && voice.tier !== tierFilter) return false;
      if (!q) return true;
      const haystack = [
        voice.id,
        voice.name,
        voice.nameZh || "",
        voice.engine,
        voice.languageLabel,
        voice.languageLabelZh || "",
        voice.accent,
        voice.description,
        voice.descriptionZh || "",
        ...voice.tags,
        ...(voice.tagsZh || []),
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [displayVoices, query, tierFilter]);

  const stopPreview = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    setPlayingId(null);
    setLoadingId(null);
  };

  const handlePreview = async (voice: VoiceOption) => {
    if (playingId === voice.id) {
      stopPreview();
      return;
    }
    stopPreview();

    if (isStaticPreview) return;

    trackEvent("voice_preview", {
      voice_id: voice.id,
      provider: voice.provider,
      is_local: Boolean(voice.browserLocal),
      placement: "voice_directory",
    });

    try {
      setLoadingId(voice.id);
      let url = blobCacheRef.current.get(voice.id);
      if (!url) {
        if (voice.browserLocal) {
          const result =
            voice.browserEngine === "supertonic"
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
          url = result.blobUrl;
          blobCacheRef.current.set(voice.id, url);
        } else {
          const res = await fetch(
            `/api/voices/preview?voiceId=${encodeURIComponent(voice.id)}`
          );
          if (!res.ok) {
            reportClientError({
              source: "tts.preview",
              severity: res.status >= 500 ? "error" : "warning",
              message: `Voice directory preview failed (HTTP ${res.status})`,
              component: "VoiceDirectoryGrid",
              voiceId: voice.id,
              provider: voice.provider,
              metadata: { status: res.status },
            });
            setLoadingId(null);
            return;
          }
          const blob = await res.blob();
          url = URL.createObjectURL(blob);
          blobCacheRef.current.set(voice.id, url);
        }
      }

      const audio = new Audio(url);
      audioRef.current = audio;
      audio.onended = () => setPlayingId(null);
      audio.onerror = () => {
        setPlayingId(null);
        setLoadingId(null);
      };
      setLoadingId(null);
      setPlayingId(voice.id);
      await audio.play();
    } catch (err) {
      const { message, stack } = extractErrorMessageAndStack(err);
      reportClientError({
        source: "tts.preview",
        severity: "error",
        message,
        stack,
        component: "VoiceDirectoryGrid",
        voiceId: voice.id,
        provider: voice.browserLocal
          ? voice.browserEngine === "supertonic"
            ? "supertonic-3"
            : "kokoro-local"
          : voice.provider,
      });
      setPlayingId(null);
      setLoadingId(null);
    }
  };

  return (
    <div>
      {searchable && (
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                {
                  id: "all",
                  zh: `全部 (${displayVoices.length})`,
                  en: `All (${displayVoices.length})`,
                },
                {
                  id: "free",
                  zh: `免费 0 积分 (${displayVoices.filter((v) => v.tier === "free").length})`,
                  en: `Free 0-Credit (${displayVoices.filter((v) => v.tier === "free").length})`,
                },
                {
                  id: "pro",
                  zh: `情感收费模型 (${displayVoices.filter((v) => v.tier === "pro").length})`,
                  en: `Expressive Paid (${displayVoices.filter((v) => v.tier === "pro").length})`,
                },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setTierFilter(tab.id)}
                className={cn(
                  "rounded-full px-3.5 py-1.5 text-xs font-medium transition-all cursor-pointer",
                  tierFilter === tab.id
                    ? "bg-[#0e1b1a] text-white shadow-2xs"
                    : "border border-[#dfe3de] bg-white text-[#525e5b] hover:border-[#c6cdc7] hover:text-[#0e1413]"
                )}
              >
                {isZh ? tab.zh : tab.en}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#85918e]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                isZh
                  ? "搜索音色、引擎或语言，如 Chirp / Supertonic / Kokoro / 韩语..."
                  : "Search voice, engine, accent (e.g. Chirp, Supertonic, Kokoro)..."
              }
              className="w-full rounded-xl border border-[#dfe3de] bg-white py-2 pl-8.5 pr-3 text-xs text-[#0e1413] placeholder:text-[#8f9b98] focus:border-teal-700/75 focus:outline-none focus:ring-3 focus:ring-teal-700/10"
            />
          </div>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((voice) => {
          const freeChannel = getVoiceFreeChannel(voice);
          const displayName = isZh ? voice.nameZh || voice.name : voice.name;
          const displayDesc = isZh
            ? voice.descriptionZh || voice.description
            : voice.description;
          const displayLang = isZh
            ? voice.languageLabelZh || voice.languageLabel
            : voice.languageLabel;
          const displayTags = isZh ? voice.tagsZh || voice.tags : voice.tags;
          const isPlaying = playingId === voice.id;
          const isLoading = loadingId === voice.id;

          return (
            <article
              key={voice.id}
              className="studio-card-interactive flex flex-col justify-between rounded-2xl p-5"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <span
                    className={cn(
                      "rounded-full px-2.5 py-0.5 font-mono text-[10.5px] font-medium",
                      voice.tier === "free"
                        ? freeChannel === "local"
                          ? "border border-sky-200 bg-sky-50 text-sky-900"
                          : freeChannel === "basic"
                            ? "border border-teal-200 bg-teal-50 text-teal-900"
                            : "border border-emerald-200 bg-emerald-50 text-emerald-900"
                        : "border border-amber-200 bg-amber-50 text-amber-900"
                    )}
                  >
                    {voice.tier === "free"
                      ? freeChannel === "local"
                        ? isZh
                          ? "浏览器本地 · 0积分"
                          : "Browser Local · 0 Credits"
                        : freeChannel === "basic"
                          ? isZh
                            ? "免费高清 · 0积分"
                            : "Free HD · 0 Credits"
                          : isZh
                            ? "免费海量 · 0积分"
                            : "Free Massive · 0 Credits"
                      : isZh
                        ? "收费情感 · 100免费试听"
                        : "Expressive · 100 Trial Credits"}
                  </span>
                  <span className="font-mono text-[10.5px] text-[#7a8683]">
                    {voice.languageCode}
                  </span>
                </div>

                <h3 className="mt-3 text-[15px] font-bold tracking-[-0.015em] text-[#0e1413]">
                  {displayName}
                </h3>
                <p className="mt-0.5 text-[11.5px] font-medium text-[#687572]">
                  {voice.engine} · {displayLang} · {voice.gender}
                </p>
                <p className="mt-2 text-xs leading-relaxed text-[#55615e]">
                  {displayDesc}
                </p>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {displayTags.slice(0, 3).map((tag) => (
                    <span
                      key={tag}
                      className="rounded-md bg-[#eff2ef] px-2 py-0.5 text-[10.5px] font-medium text-[#525e5b]"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#eaede9] pt-3.5">
                {!isStaticPreview ? (
                  <button
                    type="button"
                    onClick={() => void handlePreview(voice)}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                      isPlaying
                        ? "border-teal-700 bg-teal-700 text-white"
                        : "border-[#dfe3de] bg-white text-[#1b2422] hover:border-teal-700/60 hover:text-teal-800"
                    )}
                  >
                    {isLoading ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : isPlaying ? (
                      <Square className="h-3 w-3 fill-current" />
                    ) : (
                      <Play className="h-3 w-3 fill-current" />
                    )}
                    <span>
                      {isPlaying
                        ? isZh
                          ? "停止"
                          : "Stop"
                        : isZh
                        ? "试听"
                        : "Preview"}
                    </span>
                  </button>
                ) : (
                  <span className="font-mono text-[10.5px] text-[#8a9693]">
                    {voice.id}
                  </span>
                )}

                <Link
                  href={localizePath(
                    `/#voice=${encodeURIComponent(voice.id)}`,
                    locale
                  )}
                  onClick={() =>
                    trackEvent("seo_cta_click", {
                      placement: "voice_directory",
                      voice_id: voice.id,
                      provider: voice.provider,
                    })
                  }
                  className="group inline-flex items-center gap-1 text-xs font-semibold text-teal-800 transition-colors hover:text-[#0e1413]"
                >
                  <span>{isZh ? "去工作台配音" : "Use in Studio"}</span>
                  <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
                </Link>
              </div>
            </article>
          );
        })}
      </div>

      {filtered.length === 0 && (
        <div className="rounded-2xl border border-dashed border-[#cfd5cf] bg-white/70 p-10 text-center text-sm text-[#636f6c]">
          {isZh
            ? "未找到匹配的音色，请尝试更换搜索词。"
            : "No matching voices found. Try another search term."}
        </div>
      )}
    </div>
  );
}
