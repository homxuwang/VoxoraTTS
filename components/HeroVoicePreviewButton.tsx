"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, Play, Square } from "lucide-react";
import { trackEvent } from "@/components/GoogleAnalytics";
import { synthesizeWithBrowserKokoro } from "@/lib/tts/browser-kokoro";
import { synthesizeWithBrowserSupertonic } from "@/lib/tts/browser-supertonic";
import { PUBLIC_STATIC_VOICES } from "@/lib/tts/voices";

interface HeroVoicePreviewButtonProps {
  voiceId: string;
  label: string;
  playingLabel?: string;
  loadingLabel?: string;
  placement?: string;
  variant?: "light" | "dark";
}

/**
 * Instant one-click voice sample audition button for SEO landing pages and
 * blog headers so visitors can hear real audio above the fold without leaving.
 */
export function HeroVoicePreviewButton({
  voiceId,
  label,
  playingLabel = "Stop",
  loadingLabel = "Loading...",
  placement = "hero",
  variant = "light",
}: HeroVoicePreviewButtonProps) {
  const [status, setStatus] = useState<"idle" | "loading" | "playing">("idle");
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const blobUrlRef = useRef<string | null>(null);

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      if (blobUrlRef.current) {
        URL.revokeObjectURL(blobUrlRef.current);
        blobUrlRef.current = null;
      }
    };
  }, []);

  const stop = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    setStatus("idle");
  };

  const handleClick = async () => {
    if (status === "playing") {
      stop();
      return;
    }
    if (status === "loading") return;

    if (process.env.NEXT_PUBLIC_STATIC_PREVIEW === "true") return;

    trackEvent("voice_preview", {
      voice_id: voiceId,
      placement,
    });

    try {
      setStatus("loading");
      let url = blobUrlRef.current;

      if (!url) {
        const voice = PUBLIC_STATIC_VOICES.find((v) => v.id === voiceId);
        if (voice?.browserLocal) {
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
          blobUrlRef.current = url;
        } else {
          const res = await fetch(
            `/api/voices/preview?voiceId=${encodeURIComponent(voiceId)}`
          );
          if (!res.ok) {
            setStatus("idle");
            return;
          }
          const blob = await res.blob();
          url = URL.createObjectURL(blob);
          blobUrlRef.current = url;
        }
      }

      const audio = new Audio(url);
      audioRef.current = audio;
      audio.onended = () => setStatus("idle");
      audio.onerror = () => setStatus("idle");
      await audio.play();
      setStatus("playing");
    } catch {
      setStatus("idle");
    }
  };

  const baseClass =
    variant === "dark"
      ? "inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-white/20 sm:text-sm cursor-pointer"
      : "inline-flex items-center gap-2 rounded-xl border border-teal-700/30 bg-teal-50/90 px-4 py-2.5 text-xs font-semibold text-teal-950 transition-colors hover:bg-teal-100 sm:text-sm cursor-pointer";

  return (
    <button
      type="button"
      onClick={() => void handleClick()}
      className={baseClass}
      aria-live="polite"
    >
      {status === "loading" ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : status === "playing" ? (
        <Square className="h-3.5 w-3.5 fill-current" />
      ) : (
        <Play className="h-3.5 w-3.5 fill-current" />
      )}
      <span>
        {status === "loading"
          ? loadingLabel
          : status === "playing"
            ? playingLabel
            : label}
      </span>
    </button>
  );
}
