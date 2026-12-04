"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  Download,
  Loader2,
  Pause,
  Play,
  Volume2,
  VolumeX,
  Zap,
} from "lucide-react";
import { useLanguage } from "./LanguageProvider";
import { cn } from "@/lib/utils";

interface AudioPlayerProps {
  src: string;
  title?: string;
  subtitle?: string;
  cacheHit?: boolean;
  creditsCharged?: number;
  downloadFileName?: string;
  compact?: boolean;
}

const WAVEFORM_BARS = 52;

/** Generates deterministic, natural-looking studio waveform heights from the URL */
function buildWaveformBars(seedText: string): number[] {
  let hash = 2166136261;
  for (let i = 0; i < seedText.length; i++) {
    hash ^= seedText.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  const bars: number[] = [];
  for (let i = 0; i < WAVEFORM_BARS; i++) {
    hash = Math.imul(hash ^ (i * 2654435761), 1597334677);
    const normalized = ((hash >>> 0) % 100) / 100;
    const edgeWeight = Math.sin(((i + 1) / (WAVEFORM_BARS + 1)) * Math.PI);
    const height = Math.round(
      20 + (normalized * 70 + 10) * (0.42 + 0.58 * edgeWeight)
    );
    bars.push(Math.min(100, Math.max(16, height)));
  }
  return bars;
}

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

export function AudioPlayer({
  src,
  title,
  subtitle,
  cacheHit = false,
  creditsCharged,
  downloadFileName = "voxora-tts.mp3",
  compact = false,
}: AudioPlayerProps) {
  const { t } = useLanguage();
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [hoverRatio, setHoverRatio] = useState<number | null>(null);
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadedRecently, setDownloadedRecently] = useState(false);

  const bars = useMemo(() => buildWaveformBars(src), [src]);

  useEffect(() => {
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);
    setHoverRatio(null);
    setIsDownloading(false);
    setDownloadedRecently(false);
  }, [src]);

  const triggerBlobDownload = (href: string, filename: string) => {
    const link = document.createElement("a");
    link.href = href;
    link.download = filename;
    link.style.display = "none";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleDownload = async () => {
    if (isDownloading) return;

    const safeFileName = /\.mp3$/i.test(downloadFileName)
      ? downloadFileName
      : `${downloadFileName}.mp3`;

    // Local blob/data URLs (e.g. static demo mode) download immediately with zero network request
    if (src.startsWith("blob:") || src.startsWith("data:")) {
      triggerBlobDownload(src, safeFileName);
      setDownloadedRecently(true);
      setTimeout(() => setDownloadedRecently(false), 1800);
      return;
    }

    const isStaticPreview = process.env.NEXT_PUBLIC_STATIC_PREVIEW === "true";
    const downloadEndpoint = isStaticPreview
      ? src
      : `/api/tts/download?url=${encodeURIComponent(src)}&filename=${encodeURIComponent(safeFileName)}`;

    setIsDownloading(true);
    try {
      const response = await fetch(downloadEndpoint);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      triggerBlobDownload(objectUrl, safeFileName);
      setTimeout(() => URL.revokeObjectURL(objectUrl), 10_000);
      setDownloadedRecently(true);
      setTimeout(() => setDownloadedRecently(false), 1800);
    } catch {
      // Fallback: try direct CORS fetch of src before giving up, or trigger same-origin attachment URL
      try {
        const directRes = await fetch(src);
        if (directRes.ok) {
          const blob = await directRes.blob();
          const objectUrl = URL.createObjectURL(blob);
          triggerBlobDownload(objectUrl, safeFileName);
          setTimeout(() => URL.revokeObjectURL(objectUrl), 10_000);
          setDownloadedRecently(true);
          setTimeout(() => setDownloadedRecently(false), 1800);
          return;
        }
      } catch {
        // Fall back to direct attachment navigation (no new tab)
      }
      if (!isStaticPreview) {
        triggerBlobDownload(downloadEndpoint, safeFileName);
      }
    } finally {
      setIsDownloading(false);
    }
  };

  const togglePlay = async () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
    } else {
      try {
        await audio.play();
        setIsPlaying(true);
      } catch (err) {
        console.error("[AudioPlayer] Playback failed:", err);
      }
    }
  };

  const toggleMute = () => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.muted = !isMuted;
    setIsMuted(!isMuted);
  };

  const cycleRate = () => {
    const rates = [1, 1.25, 1.5, 0.75];
    const next = rates[(rates.indexOf(playbackRate) + 1) % rates.length];
    setPlaybackRate(next);
    if (audioRef.current) {
      audioRef.current.playbackRate = next;
    }
  };

  const handleSeek = (ratio: number) => {
    const audio = audioRef.current;
    if (!audio || !duration) return;
    const clamped = Math.max(0, Math.min(1, ratio));
    audio.currentTime = clamped * duration;
    setCurrentTime(audio.currentTime);
  };

  const progressRatio = duration > 0 ? currentTime / duration : 0;
  const activeBarIndex = Math.floor(progressRatio * bars.length);
  const isDarkDeck = !compact;

  return (
    <div
      className={cn(
        "transition-all",
        isDarkDeck
          ? "studio-console voxora-fade-up rounded-2xl p-5 text-white"
          : "rounded-xl border border-[#e3e6e2] bg-[#f8faf8] p-3"
      )}
    >
      <audio
        ref={audioRef}
        src={src}
        preload="metadata"
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
        onEnded={() => setIsPlaying(false)}
        onPause={() => setIsPlaying(false)}
        onPlay={() => setIsPlaying(true)}
      />

      {!compact && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2.5 border-b border-white/[0.08] pb-3.5">
          <div className="flex min-w-0 items-center gap-3">
            {/* Machined live acoustic level meter */}
            <span
              aria-hidden="true"
              className={cn(
                "flex h-8 w-8 shrink-0 items-center justify-center gap-[2.5px] rounded-xl border transition-colors",
                isPlaying
                  ? "border-teal-400/35 bg-teal-400/12"
                  : "border-white/10 bg-white/[0.04]"
              )}
            >
              {[56, 95, 72, 48].map((h, i) => (
                <span
                  key={i}
                  style={{
                    height: `${Math.round(h * 0.16)}px`,
                    animationDelay: `${i * 0.13}s`,
                  }}
                  className={cn(
                    "w-[2px] rounded-full transition-colors",
                    isPlaying
                      ? "voxora-eq-bar bg-teal-300"
                      : "bg-white/40"
                  )}
                />
              ))}
            </span>

            <div className="min-w-0">
              <p className="truncate text-sm font-semibold tracking-tight text-white">
                {title ?? t.player.generatedAudio}
              </p>
              {subtitle && (
                <p className="truncate font-mono text-[11px] text-white/50">
                  {subtitle}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 font-mono text-[10px] font-medium tracking-wider text-white/65">
              <span
                className={cn(
                  "h-1.5 w-1.5 rounded-full transition-colors",
                  isPlaying ? "bg-teal-400" : "bg-white/30"
                )}
              />
              MP3 · 24 kHz
            </span>

            {cacheHit && (
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/25 bg-emerald-400/12 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300">
                <Zap className="h-3 w-3" />
                {t.player.cacheHitBadge}
              </span>
            )}

            {typeof creditsCharged === "number" && !cacheHit && (
              <span className="inline-flex items-center rounded-full border border-white/12 bg-white/[0.06] px-2.5 py-0.5 font-mono text-[11px] font-medium text-white/80">
                {creditsCharged === 0
                  ? t.player.freeLabel
                  : t.player.creditsLabel(creditsCharged)}
              </span>
            )}
          </div>
        </div>
      )}

      <div className="flex items-center gap-3.5">
        {/* Tactile Play / Pause Control */}
        <div className="relative shrink-0">
          {isPlaying && (
            <span
              aria-hidden="true"
              className={cn(
                "voxora-sonic-ring pointer-events-none absolute inset-0 rounded-full border",
                isDarkDeck ? "border-teal-300/60" : "border-teal-600/50"
              )}
            />
          )}
          <button
            type="button"
            onClick={() => void togglePlay()}
            aria-label={isPlaying ? "Pause audio" : "Play audio"}
            className={cn(
              "relative flex items-center justify-center rounded-full transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-95 cursor-pointer",
              isDarkDeck
                ? "h-11 w-11 bg-teal-400 text-[#071514] shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_4px_16px_-2px_rgba(45,212,191,0.48)] hover:bg-teal-300"
                : "h-9 w-9 bg-[#0e1b1a] text-white shadow-xs hover:bg-[#162b29]"
            )}
          >
            {isPlaying ? (
              <Pause className="h-4 w-4 fill-current" />
            ) : (
              <Play className="h-4 w-4 translate-x-[1px] fill-current" />
            )}
          </button>
        </div>

        {/* Precision Interactive Acoustic Waveform Scrubber */}
        <div className="min-w-0 flex-1">
          <div
            role="slider"
            tabIndex={0}
            aria-label="Audio playback progress"
            aria-valuemin={0}
            aria-valuemax={Math.round(duration || 100)}
            aria-valuenow={Math.round(currentTime)}
            onClick={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              handleSeek((e.clientX - rect.left) / rect.width);
            }}
            onMouseMove={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const r = Math.max(
                0,
                Math.min(1, (e.clientX - rect.left) / rect.width)
              );
              setHoverRatio(r);
            }}
            onMouseLeave={() => setHoverRatio(null)}
            onKeyDown={(e) => {
              if (e.key === "ArrowRight") handleSeek(progressRatio + 0.05);
              if (e.key === "ArrowLeft") handleSeek(progressRatio - 0.05);
            }}
            className={cn(
              "group relative flex cursor-pointer items-center gap-[2.5px] rounded-xl px-3 transition-colors",
              isDarkDeck
                ? "h-12 bg-black/35 ring-1 ring-white/[0.08] hover:ring-white/[0.15]"
                : "h-10 bg-white ring-1 ring-[#e2e6e2] hover:ring-[#cbd2cc]"
            )}
          >
            {/* Subtle center axis */}
            <span
              aria-hidden="true"
              className={cn(
                "pointer-events-none absolute inset-x-3 top-1/2 h-px -translate-y-1/2",
                isDarkDeck ? "bg-white/[0.08]" : "bg-[#e7ebe7]"
              )}
            />

            {/* Hover scrub precision hairline & timestamp */}
            {hoverRatio !== null && (
              <>
                <span
                  aria-hidden="true"
                  style={{ left: `${hoverRatio * 100}%` }}
                  className={cn(
                    "pointer-events-none absolute top-1.5 bottom-1.5 z-10 w-px",
                    isDarkDeck ? "bg-white/40" : "bg-[#0e1413]/30"
                  )}
                />
                {duration > 0 && (
                  <span
                    aria-hidden="true"
                    style={{
                      left: `clamp(16px, ${hoverRatio * 100}%, calc(100% - 16px))`,
                    }}
                    className={cn(
                      "pointer-events-none absolute -top-6 z-20 -translate-x-1/2 rounded px-1.5 py-0.5 font-mono text-[10px] tabular-nums shadow-xs",
                      isDarkDeck
                        ? "bg-white text-[#0b1313]"
                        : "bg-[#0e1413] text-white"
                    )}
                  >
                    {formatTime(hoverRatio * duration)}
                  </span>
                )}
              </>
            )}

            {/* Active playhead hairline */}
            {duration > 0 && (
              <span
                aria-hidden="true"
                style={{
                  left: `${Math.min(100, Math.max(0, progressRatio * 100))}%`,
                }}
                className={cn(
                  "pointer-events-none absolute top-1.5 bottom-1.5 z-10 w-[1.5px] rounded-full transition-[left] duration-100",
                  isDarkDeck ? "bg-teal-300" : "bg-teal-700"
                )}
              />
            )}

            {bars.map((height, idx) => {
              const barProgress = (idx + 0.5) / bars.length;
              const isPlayed = barProgress <= progressRatio;
              const isHovered =
                hoverRatio !== null && barProgress <= hoverRatio && !isPlayed;
              const isNearPlayhead =
                isPlaying && Math.abs(idx - activeBarIndex) <= 2;

              return (
                <span
                  key={idx}
                  style={{
                    height: `${height}%`,
                    animationDelay: isNearPlayhead
                      ? `${(idx % 4) * 0.1}s`
                      : undefined,
                  }}
                  className={cn(
                    "relative z-[1] flex-1 rounded-full transition-colors duration-150",
                    isDarkDeck
                      ? isPlayed
                        ? "bg-teal-400"
                        : isHovered
                          ? "bg-white/45"
                          : "bg-white/20 group-hover:bg-white/28"
                      : isPlayed
                        ? "bg-teal-700"
                        : isHovered
                          ? "bg-teal-600/35"
                          : "bg-[#d2d7d2] group-hover:bg-[#bec5bf]",
                    isNearPlayhead &&
                      (isDarkDeck
                        ? "voxora-eq-bar bg-teal-200"
                        : "voxora-eq-bar bg-teal-500")
                  )}
                />
              );
            })}
          </div>

          <div
            className={cn(
              "mt-1.5 flex items-center justify-between font-mono text-[11px] tabular-nums",
              isDarkDeck ? "text-white/45" : "text-[#6c7875]"
            )}
          >
            <span
              className={cn(
                isPlaying &&
                  (isDarkDeck
                    ? "font-medium text-teal-300"
                    : "font-medium text-teal-800")
              )}
            >
              {formatTime(currentTime)}
            </span>
            <span>{formatTime(duration)}</span>
          </div>
        </div>

        {/* Speed, Mute & MP3 Download */}
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={cycleRate}
            className={cn(
              "h-8 rounded-lg border px-2 font-mono text-[11px] font-medium tabular-nums transition-colors cursor-pointer",
              isDarkDeck
                ? "border-white/12 bg-white/[0.06] text-white/80 hover:bg-white/[0.12] hover:text-white"
                : "border-[#dfe3de] bg-white text-[#2e3835] hover:bg-[#f0f2ef]"
            )}
            title="Playback speed"
          >
            {playbackRate}x
          </button>

          <button
            type="button"
            onClick={toggleMute}
            className={cn(
              "hidden sm:flex h-8 w-8 items-center justify-center rounded-lg transition-colors cursor-pointer",
              isDarkDeck
                ? "text-white/65 hover:bg-white/10 hover:text-white"
                : "text-[#576360] hover:bg-[#e8ece8] hover:text-[#0e1413]"
            )}
            aria-label={isMuted ? "Unmute" : "Mute"}
          >
            {isMuted ? (
              <VolumeX className="h-4 w-4" />
            ) : (
              <Volume2 className="h-4 w-4" />
            )}
          </button>

          <button
            type="button"
            onClick={() => void handleDownload()}
            disabled={isDownloading}
            className={cn(
              "inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-medium transition-all disabled:opacity-60 cursor-pointer",
              isDarkDeck
                ? "bg-white text-[#0b1313] shadow-xs hover:bg-teal-50"
                : "border border-[#d5dad5] bg-white text-[#1a2220] shadow-2xs hover:bg-[#f0f2ef]"
            )}
            title={t.player.downloadMp3}
          >
            {isDownloading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : downloadedRecently ? (
              <Check className="h-3.5 w-3.5 text-emerald-600" />
            ) : (
              <Download className="h-3.5 w-3.5" />
            )}
            <span className="hidden sm:inline">{t.player.downloadMp3}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
