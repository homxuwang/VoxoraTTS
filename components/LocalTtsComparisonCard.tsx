"use client";

import { useEffect, useRef, useState } from "react";
import { CheckCircle2, Cpu, Loader2, Play, Square, Zap } from "lucide-react";
import type { Locale } from "@/lib/i18n";
import { synthesizeWithBrowserKokoro } from "@/lib/tts/browser-kokoro";
import { synthesizeWithBrowserSupertonic } from "@/lib/tts/browser-supertonic";
import { trackEvent } from "./GoogleAnalytics";

type BenchSampleKey = "en" | "ko" | "ja";

interface BenchSampleText {
  label: { zh: string; en: string };
  text: string;
}

const BENCH_SAMPLES: Record<BenchSampleKey, BenchSampleText> = {
  en: {
    label: { zh: "英语同句对比", en: "English Sample" },
    text: "Welcome to VoxoraTTS. This exact sentence lets you compare voice clarity, synthesis speed, and local browser privacy.",
  },
  ko: {
    label: { zh: "韩语同句对比", en: "Korean Sample" },
    text: "안녕하세요, 보소라 TTS입니다. 같은 문장으로 클라우드 음성과 브라우저 로컬 오프라인 음성의 자연스러움과 속도를 비교해 보세요.",
  },
  ja: {
    label: { zh: "日语同句对比", en: "Japanese Sample" },
    text: "こんにちは、VoxoraTTSです。同じ文章でクラウド音声とブラウザローカル音声の自然さと生成速度を比較できます。",
  },
};

interface EngineRowConfig {
  id: "supertonic" | "kokoro" | "chirp";
  name: string;
  badge: { zh: string; en: string };
  firstLoadSize: { zh: string; en: string };
  typicalSpeed: { zh: string; en: string };
  loginRequired: { zh: string; en: string };
  maxChars: string;
  format: string;
  bestFor: { zh: string; en: string };
  voiceByLang: Partial<Record<BenchSampleKey, string>>;
}

const ENGINE_ROWS: EngineRowConfig[] = [
  {
    id: "supertonic",
    name: "Supertonic 3 (99M ONNX)",
    badge: { zh: "浏览器本地 · 31 语种", en: "Browser Local · 31 Langs" },
    firstLoadSize: { zh: "~398 MB（仅首次缓存）", en: "~398 MB (cached once)" },
    typicalSpeed: {
      zh: "WebGPU 约 1–3 秒 / WASM 约 4–9 秒",
      en: "~1–3s WebGPU / ~4–9s WASM",
    },
    loginRequired: { zh: "免登录（无限次）", en: "No login (Unlimited)" },
    maxChars: "3,000",
    format: "44.1 kHz WAV",
    bestFor: {
      zh: "韩/日/欧语长文、隐私离线、零限流",
      en: "Korean/Japanese/EU long scripts & offline privacy",
    },
    voiceByLang: {
      en: "st3_f3_multi",
      ko: "st3_f1_ko",
      ja: "st3_f2_ja",
    },
  },
  {
    id: "kokoro",
    name: "Kokoro-82M (82M ONNX)",
    badge: { zh: "浏览器本地 · 美英音", en: "Browser Local · US/UK EN" },
    firstLoadSize: { zh: "~92 MB（仅首次缓存）", en: "~92 MB (cached once)" },
    typicalSpeed: {
      zh: "WebGPU 约 0.8–2.5 秒 / WASM 约 3–7 秒",
      en: "~0.8–2.5s WebGPU / ~3–7s WASM",
    },
    loginRequired: { zh: "免登录（无限次）", en: "No login (Unlimited)" },
    maxChars: "3,000",
    format: "24 kHz WAV",
    bestFor: {
      zh: "英文长文、播客/有声书、轻量快加载",
      en: "Long English narration, podcasts & lightweight cache",
    },
    voiceByLang: {
      en: "af_heart",
    },
  },
  {
    id: "chirp",
    name: "Google Chirp 3: HD",
    badge: { zh: "云端官方 · 41 音色", en: "Cloud Official · 41 Voices" },
    firstLoadSize: { zh: "0 MB（免下载）", en: "0 MB (instant cloud)" },
    typicalSpeed: { zh: "云端约 1–2 秒直出", en: "~1–2s cloud API" },
    loginRequired: { zh: "免费账号（30 次/天）", en: "Free account (30/day)" },
    maxChars: "500",
    format: "24 kHz MP3",
    bestFor: {
      zh: "短口播、多语种真人对话感、移动设备",
      en: "Short hooks, lifelike dialogue & low-spec devices",
    },
    voiceByLang: {
      en: "en-US-Chirp3-HD-Aoede",
      ko: "ko-KR-Chirp3-HD-Kore",
      ja: "ja-JP-Chirp3-HD-Aoede",
    },
  },
];

interface Measurement {
  elapsedSec: number;
  audioSec?: number;
}

/**
 * Interactive same-text benchmark & real-time audition matrix for the
 * Supertonic 3 and Kokoro-82M model landing pages.
 */
export function LocalTtsComparisonCard({
  locale,
  focusModel,
}: {
  locale: Locale;
  focusModel: "supertonic-3" | "kokoro-tts";
}) {
  const isZh = locale === "zh";
  const [sampleKey, setSampleKey] = useState<BenchSampleKey>("en");
  const [activeId, setActiveId] = useState<string | null>(null);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [errorById, setErrorById] = useState<Record<string, string>>({});
  const [measurements, setMeasurements] = useState<Record<string, Measurement>>({});
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const cacheRef = useRef<Map<string, string>>(new Map());

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  const stopPlayback = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    setActiveId(null);
  };

  const handleAudition = async (row: EngineRowConfig) => {
    const voiceId = row.voiceByLang[sampleKey];
    if (!voiceId) return;

    const runKey = `${row.id}:${sampleKey}`;
    if (activeId === runKey) {
      stopPlayback();
      return;
    }
    stopPlayback();
    setErrorById((prev) => ({ ...prev, [runKey]: "" }));

    if (process.env.NEXT_PUBLIC_STATIC_PREVIEW === "true") return;

    trackEvent("voice_preview", {
      voice_id: voiceId,
      placement: `benchmark:${focusModel}:${row.id}:${sampleKey}`,
    });

    try {
      setLoadingId(runKey);
      let blobUrl = cacheRef.current.get(runKey);

      if (!blobUrl) {
        const startedAt = performance.now();
        if (row.id === "supertonic") {
          const styleName =
            sampleKey === "ko" ? "F1" : sampleKey === "ja" ? "F2" : "F3";
          const res = await synthesizeWithBrowserSupertonic({
            text: BENCH_SAMPLES[sampleKey].text,
            styleName,
            lang: sampleKey,
            speed: 1.05,
          });
          blobUrl = res.blobUrl;
          const elapsedSec = (performance.now() - startedAt) / 1000;
          setMeasurements((prev) => ({
            ...prev,
            [runKey]: { elapsedSec, audioSec: res.durationSec },
          }));
        } else if (row.id === "kokoro") {
          const res = await synthesizeWithBrowserKokoro({
            text: BENCH_SAMPLES.en.text,
            voiceId,
            speed: 1.0,
          });
          blobUrl = res.blobUrl;
          const elapsedSec = (performance.now() - startedAt) / 1000;
          setMeasurements((prev) => ({
            ...prev,
            [runKey]: { elapsedSec, audioSec: res.durationSec },
          }));
        } else {
          const res = await fetch(
            `/api/voices/preview?voiceId=${encodeURIComponent(voiceId)}`
          );
          if (!res.ok) {
            throw new Error(`HTTP ${res.status}`);
          }
          const blob = await res.blob();
          blobUrl = URL.createObjectURL(blob);
          const elapsedSec = (performance.now() - startedAt) / 1000;
          setMeasurements((prev) => ({
            ...prev,
            [runKey]: { elapsedSec },
          }));
        }
        cacheRef.current.set(runKey, blobUrl);
      }

      const audio = new Audio(blobUrl);
      audioRef.current = audio;
      audio.onended = () => setActiveId(null);
      audio.onerror = () => setActiveId(null);
      await audio.play();
      setActiveId(runKey);
    } catch {
      setErrorById((prev) => ({
        ...prev,
        [runKey]: isZh
          ? "试听加载失败，请稍后重试"
          : "Audio failed to load. Please retry.",
      }));
    } finally {
      setLoadingId(null);
    }
  };

  const sampleLanguages: BenchSampleKey[] =
    focusModel === "supertonic-3" ? ["en", "ko", "ja"] : ["en", "ko", "ja"];

  return (
    <section
      aria-label={isZh ? "同句实测对比" : "Same-Text Live Benchmark"}
      className="studio-surface mb-12 overflow-hidden rounded-2xl border border-[#dfe4df]"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e5e9e4] bg-[#f7faf7] px-5 py-4 sm:px-6">
        <div>
          <p className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-teal-700">
            <Zap className="h-3.5 w-3.5" />
            {isZh ? "LIVE SAME-TEXT BENCHMARK" : "LIVE SAME-TEXT BENCHMARK"}
          </p>
          <h2 className="mt-1 text-lg font-bold tracking-[-0.02em] text-[#0e1413] sm:text-xl">
            {isZh
              ? "同一句文本实测对比：首载大小、耗时、登录条件与真实试听"
              : "Same-Text Side-by-Side Comparison: Cache Size, Latency, Login & Live Audio"}
          </h2>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {sampleLanguages.map((lang) => (
            <button
              key={lang}
              type="button"
              onClick={() => {
                stopPlayback();
                setSampleKey(lang);
              }}
              className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                sampleKey === lang
                  ? "border-[#0e1b1a] bg-[#0e1b1a] text-white"
                  : "border-[#d8ded9] bg-white text-[#4f5b58] hover:border-teal-700/50"
              }`}
            >
              {isZh ? BENCH_SAMPLES[lang].label.zh : BENCH_SAMPLES[lang].label.en}
            </button>
          ))}
        </div>
      </div>

      {/* Shared test sentence */}
      <div className="border-b border-[#eaede9] bg-white px-5 py-3.5 sm:px-6">
        <p className="font-mono text-[10.5px] uppercase tracking-wider text-[#6d7976]">
          {isZh ? "实测对比文本（点击下方按钮直接用本机算力 / 云端合成）" : "Shared test sentence (runs live in your browser for local models)"}
        </p>
        <p className="mt-1 text-sm font-medium text-[#1b2422]">
          “{BENCH_SAMPLES[sampleKey].text}”
        </p>
      </div>

      {/* Side-by-side matrix */}
      <div className="overflow-x-auto bg-white">
        <table className="w-full min-w-[780px] border-collapse text-left text-xs sm:text-[13px]">
          <thead>
            <tr className="border-b border-[#e5e9e4] bg-[#fafbfa] text-[#4f5b58]">
              <th className="px-4 py-3 font-semibold">{isZh ? "模型引擎" : "Engine"}</th>
              <th className="px-4 py-3 font-semibold">{isZh ? "真实试听与本机耗时" : "Live Audition & Time"}</th>
              <th className="px-4 py-3 font-semibold">{isZh ? "首载大小" : "First Load"}</th>
              <th className="px-4 py-3 font-semibold">{isZh ? "典型耗时参考" : "Typical Speed"}</th>
              <th className="px-4 py-3 font-semibold">{isZh ? "登录要求" : "Login"}</th>
              <th className="px-4 py-3 font-semibold">{isZh ? "上限 / 格式" : "Limit / Format"}</th>
              <th className="px-4 py-3 font-semibold">{isZh ? "最适用场景" : "Best For"}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#eef1ee] text-[#2a3533]">
            {ENGINE_ROWS.map((row) => {
              const voiceId = row.voiceByLang[sampleKey];
              const runKey = `${row.id}:${sampleKey}`;
              const isLoading = loadingId === runKey;
              const isPlaying = activeId === runKey;
              const measured = measurements[runKey];
              const errMsg = errorById[runKey];
              const isFocused =
                (focusModel === "supertonic-3" && row.id === "supertonic") ||
                (focusModel === "kokoro-tts" && row.id === "kokoro");

              return (
                <tr
                  key={row.id}
                  className={isFocused ? "bg-teal-50/35" : "hover:bg-[#fafbfa]"}
                >
                  <td className="px-4 py-3.5 align-top">
                    <div className="font-semibold text-[#0e1413]">{row.name}</div>
                    <div className="mt-1 inline-flex items-center gap-1 rounded-full border border-teal-200/80 bg-teal-50 px-2 py-0.5 font-mono text-[10px] text-teal-900">
                      <Cpu className="h-2.5 w-2.5" />
                      {isZh ? row.badge.zh : row.badge.en}
                    </div>
                  </td>
                  <td className="px-4 py-3.5 align-top">
                    {voiceId ? (
                      <div className="flex flex-col items-start gap-1.5">
                        <button
                          type="button"
                          onClick={() => void handleAudition(row)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#0e1b1a] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-teal-900 cursor-pointer"
                        >
                          {isLoading ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : isPlaying ? (
                            <Square className="h-3 w-3 fill-current" />
                          ) : (
                            <Play className="h-3 w-3 fill-current" />
                          )}
                          <span>
                            {isLoading
                              ? isZh
                                ? "合成中..."
                                : "Synthesizing..."
                              : isPlaying
                                ? isZh
                                  ? "停止"
                                  : "Stop"
                                : row.id === "chirp"
                                  ? isZh
                                    ? "试听云端样本"
                                    : "Play Cloud Sample"
                                  : isZh
                                    ? "本机实测同句"
                                    : "Synthesize & Play"}
                          </span>
                        </button>
                        {measured && (
                          <span className="inline-flex items-center gap-1 font-mono text-[10.5px] text-teal-800">
                            <CheckCircle2 className="h-3 w-3" />
                            {isZh
                              ? `本次 ${measured.elapsedSec.toFixed(2)}s${measured.audioSec ? `（音频 ${measured.audioSec.toFixed(1)}s）` : ""}`
                              : `Measured ${measured.elapsedSec.toFixed(2)}s${measured.audioSec ? ` (${measured.audioSec.toFixed(1)}s audio)` : ""}`}
                          </span>
                        )}
                        {errMsg && (
                          <span className="text-[11px] text-red-700">{errMsg}</span>
                        )}
                      </div>
                    ) : (
                      <span className="text-xs text-[#7c8885]">
                        {isZh ? "仅支持英语（en-US / en-GB）" : "English only (US/UK)"}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3.5 align-top font-mono text-xs">
                    {isZh ? row.firstLoadSize.zh : row.firstLoadSize.en}
                  </td>
                  <td className="px-4 py-3.5 align-top text-xs text-[#4f5b58]">
                    {isZh ? row.typicalSpeed.zh : row.typicalSpeed.en}
                  </td>
                  <td className="px-4 py-3.5 align-top font-medium">
                    {isZh ? row.loginRequired.zh : row.loginRequired.en}
                  </td>
                  <td className="px-4 py-3.5 align-top font-mono text-xs">
                    <div>
                      {row.maxChars} {isZh ? "字/次" : "chars"}
                    </div>
                    <div className="mt-0.5 text-[#6d7976]">{row.format}</div>
                  </td>
                  <td className="px-4 py-3.5 align-top text-xs text-[#4f5b58]">
                    {isZh ? row.bestFor.zh : row.bestFor.en}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="border-t border-[#eaede9] bg-[#fafbfa] px-5 py-2.5 text-[11px] text-[#6d7976] sm:px-6">
        {isZh
          ? "说明：Supertonic 3 与 Kokoro-82M 在点击后会在你的浏览器本地真实推理该句子并记录耗时（首次需下载模型权重并缓存，二次生成会显著更快）；Google Chirp 3: HD 为云端预缓存示例音频试听，正式工作台自定义合成需免费登录。"
          : "Note: Supertonic 3 and Kokoro-82M synthesize the exact sentence live on your device and display your measured time (first run includes one-time weight download/cache). Google Chirp 3: HD plays a cached cloud sample; custom cloud generation requires a free account."}
      </div>
    </section>
  );
}
