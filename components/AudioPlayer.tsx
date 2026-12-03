"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Download,
  Pause,
  Play,
  Volume2,
  VolumeX,
  Zap,
} from "lucide-react";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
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

const WAVEFORM_BARS = 44;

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
    // Envelope curve so edges taper naturally like spoken audio
    const edgeWeight = Math.sin(((i + 1) / (WAVEFORM_BARS + 1)) * Math.PI);
    const height = Math.round(22 + (normalized * 68 + 10) * (0.45 + 0.55 * edgeWeight));
    bars.push(Math.min(100, Math.max(18, height)));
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

  const bars = useMemo(() => buildWaveformBars(src), [src]);

  useEffect(() => {
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);
  }, [src]);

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

  return (
    <div
      className={cn(
        "rounded-2xl border border-stone-200/90 bg-white/95 shadow-2xs transition-all",
        compact ? "p-3" : "p-4 sm:p-5"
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
        <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            {/* Minimal live acoustic level indicator */}
            <span
              aria-hidden="true"
              className={cn(
                "flex h-7 w-7 shrink-0 items-center justify-center gap-[2px] rounded-lg border transition-colors",
                isPlaying
                  ? "border-teal-200 bg-teal-50/80"
                  : "border-stone-200 bg-stone-50"
              )}
            >
              {[58, 95, 72, 46].map((h, i) => (
                <span
                  key={i}
                  style={{
                    height: `${Math.round(h * 0.14)}px`,
                    animationDelay: `${i * 0.13}s`,
                  }}
                  className={cn(
                    "w-[2px] rounded-full transition-colors",
                    isPlaying
                      ? "voxora-eq-bar bg-teal-700"
                      : "bg-stone-400/80"
                  )}
                />
              ))}
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-stone-950">
                {title ?? t.player.generatedAudio}
              </p>
              {subtitle && (
                <p className="truncate text-xs text-stone-500">{subtitle}</p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="hidden sm:inline-flex items-center gap-1 rounded-md border border-stone-200/80 bg-stone-50 px-2 py-0.5 font-mono text-[10px] font-medium tracking-wide text-stone-500">
              <span
                className={cn(
                  "h-1.5 w-1.5 rounded-full transition-colors",
                  isPlaying ? "bg-teal-500" : "bg-stone-300"
                )}
              />
              MP3 · 24kHz
            </span>
            {cacheHit && (
              <Badge variant="success">
                <Zap className="h-3 w-3" />
                {t.player.cacheHitBadge}
              </Badge>
            )}
            {typeof creditsCharged === "number" && !cacheHit && (
              <Badge variant="secondary">
                {creditsCharged === 0
                  ? t.player.freeLabel
                  : t.player.creditsLabel(creditsCharged)}
              </Badge>
            )}
          </div>
        </div>
      )}

      <div className="flex items-center gap-3.5">
        <div className="relative shrink-0">
          {isPlaying && (
            <span
              aria-hidden="true"
              className="voxora-sonic-ring pointer-events-none absolute inset-0 rounded-full border border-teal-600/50"
            />
          )}
          <Button
            type="button"
            size="icon"
            variant="default"
            onClick={() => void togglePlay()}
            aria-label={isPlaying ? "Pause audio" : "Play audio"}
            className="relative h-10 w-10 rounded-full shadow-xs"
          >
            {isPlaying ? (
              <Pause className="h-4 w-4 fill-current" />
            ) : (
              <Play className="h-4 w-4 translate-x-[1px] fill-current" />
            )}
          </Button>
        </div>

        {/* Precision Acoustic Waveform Scrubber with Playhead */}
        <div className="flex-1 min-w-0">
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
            onKeyDown={(e) => {
              if (e.key === "ArrowRight") handleSeek(progressRatio + 0.05);
              if (e.key === "ArrowLeft") handleSeek(progressRatio - 0.05);
            }}
            className="group relative flex h-11 cursor-pointer items-center gap-[3px] rounded-xl bg-stone-50/90 px-2.5 ring-1 ring-stone-200/70 transition-colors hover:bg-stone-100/70"
          >
            {/* Subtle acoustic center axis */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-2.5 top-1/2 h-px -translate-y-1/2 bg-stone-200/70"
            />

            {/* Precision playhead hairline */}
            {duration > 0 && (
              <span
                aria-hidden="true"
                style={{ left: `calc(${Math.min(100, Math.max(0, progressRatio * 100))}% )` }}
                className="pointer-events-none absolute top-1.5 bottom-1.5 z-10 w-[1.5px] rounded-full bg-teal-600/90 transition-[left] duration-100"
              />
            )}

            {bars.map((height, idx) => {
              const barProgress = (idx + 0.5) / bars.length;
              const isPlayed = barProgress <= progressRatio;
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
                    isPlayed
                      ? "bg-teal-700"
                      : "bg-stone-300/85 group-hover:bg-stone-400/75",
                    isNearPlayhead && "voxora-eq-bar bg-teal-500"
                  )}
                />
              );
            })}
          </div>
          <div className="mt-1.5 flex items-center justify-between font-mono text-[11px] tabular-nums text-stone-500">
            <span className={cn(isPlaying && "font-medium text-teal-800")}>
              {formatTime(currentTime)}
            </span>
            <span>{formatTime(duration)}</span>
          </div>
        </div>

        {/* Speed, Mute & MP3 Download */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={cycleRate}
            className="rounded-md border border-stone-200 bg-white px-2 py-1 font-mono text-[11px] font-medium text-stone-700 hover:bg-stone-100 cursor-pointer"
            title="Playback speed"
          >
            {playbackRate}x
          </button>

          <button
            type="button"
            onClick={toggleMute}
            className="hidden sm:flex h-8 w-8 items-center justify-center rounded-md text-stone-600 hover:bg-stone-200/70 hover:text-stone-900 cursor-pointer"
            aria-label={isMuted ? "Unmute" : "Mute"}
          >
            {isMuted ? (
              <VolumeX className="h-4 w-4" />
            ) : (
              <Volume2 className="h-4 w-4" />
            )}
          </button>

          <a
            href={src}
            download={downloadFileName}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-stone-300 bg-white px-2.5 text-xs font-medium text-stone-800 shadow-2xs transition-colors hover:bg-stone-100"
            title={t.player.downloadMp3}
          >
            <Download className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{t.player.downloadMp3}</span>
          </a>
        </div>
      </div>
    </div>
  );
}
