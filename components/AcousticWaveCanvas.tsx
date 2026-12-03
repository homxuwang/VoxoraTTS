"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

interface AcousticWaveCanvasProps {
  /** Visual kinetic state of the oscilloscope */
  mode?: "idle" | "active" | "synthesizing";
  /** Accent tone matching Free (teal) or Paid/Pro (amber) models */
  accent?: "teal" | "amber";
  /** Optional subtle kinetic impulse (e.g. text length / typing activity) */
  activityPulse?: number;
  className?: string;
}

/**
 * Minimalist precision harmonic oscilloscope (inspired by Braun / Teenage Engineering / Apple Pro Audio).
 * Renders 3 razor-sharp anti-aliased harmonic ribbons that breathe gently at rest
 * and accelerate fluidly during voice previewing or active speech synthesis.
 */
export function AcousticWaveCanvas({
  mode = "idle",
  accent = "teal",
  activityPulse = 0,
  className,
}: AcousticWaveCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const modeRef = useRef(mode);
  const accentRef = useRef(accent);
  const impulseRef = useRef(0);
  const prevPulseRef = useRef(activityPulse);

  modeRef.current = mode;
  accentRef.current = accent;

  useEffect(() => {
    if (activityPulse !== prevPulseRef.current) {
      prevPulseRef.current = activityPulse;
      impulseRef.current = Math.min(1, impulseRef.current + 0.42);
    }
  }, [activityPulse]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let rafId = 0;
    let phase = 0;
    let smoothAmp = modeRef.current === "idle" ? 0.28 : 0.9;
    let smoothSpeed = modeRef.current === "idle" ? 0.018 : 0.055;
    let width = 0;
    let height = 0;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = rect.width;
      height = rect.height;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const drawFrame = (animate: boolean) => {
      if (width === 0 || height === 0) return;

      const currentMode = modeRef.current;
      const targetAmp =
        currentMode === "synthesizing"
          ? 1.0
          : currentMode === "active"
            ? 0.78
            : 0.25 + impulseRef.current * 0.38;
      const targetSpeed =
        currentMode === "synthesizing"
          ? 0.068
          : currentMode === "active"
            ? 0.048
            : 0.016 + impulseRef.current * 0.025;

      if (animate) {
        smoothAmp += (targetAmp - smoothAmp) * 0.07;
        smoothSpeed += (targetSpeed - smoothSpeed) * 0.07;
        impulseRef.current *= 0.93;
        if (impulseRef.current < 0.005) impulseRef.current = 0;
        phase += smoothSpeed;
      }

      ctx.clearRect(0, 0, width, height);

      const midY = height / 2;
      const maxH = height * 0.4;

      // Subtle machined center reference hairline
      ctx.beginPath();
      ctx.moveTo(0, midY);
      ctx.lineTo(width, midY);
      ctx.strokeStyle = "rgba(255, 255, 255, 0.075)";
      ctx.lineWidth = 1;
      ctx.stroke();

      const isAmber = accentRef.current === "amber";
      const layers = [
        {
          freq: 1.75,
          speedMul: 0.8,
          ampMul: 0.56,
          lineWidth: 1.05,
          color: isAmber
            ? "rgba(251, 191, 36, 0.24)"
            : "rgba(94, 234, 212, 0.22)",
        },
        {
          freq: 2.6,
          speedMul: -1.15,
          ampMul: 0.76,
          lineWidth: 1.25,
          color: isAmber
            ? "rgba(245, 158, 11, 0.48)"
            : "rgba(45, 212, 191, 0.46)",
        },
        {
          freq: 2.05,
          speedMul: 1.4,
          ampMul: 1.0,
          lineWidth: 1.65,
          color: isAmber
            ? "rgba(253, 224, 71, 0.92)"
            : "rgba(125, 249, 228, 0.92)",
        },
      ];

      const step = Math.max(2, Math.floor(width / 140));

      for (const layer of layers) {
        ctx.beginPath();
        for (let x = 0; x <= width; x += step) {
          const normX = x / width;
          // Smooth Hann window envelope so waves taper cleanly to zero at edges
          const envelope = Math.pow(Math.sin(normX * Math.PI), 1.65);
          const harmonic =
            Math.sin(normX * Math.PI * 2 * layer.freq + phase * layer.speedMul) *
              0.68 +
            Math.sin(
              normX * Math.PI * 2 * (layer.freq * 1.9) -
                phase * layer.speedMul * 0.72
            ) *
              0.32;
          const y = midY + harmonic * envelope * maxH * smoothAmp * layer.ampMul;
          if (x === 0) {
            ctx.moveTo(x, y);
          } else {
            ctx.lineTo(x, y);
          }
        }
        ctx.strokeStyle = layer.color;
        ctx.lineWidth = layer.lineWidth;
        ctx.lineCap = "round";
        ctx.stroke();
      }
    };

    if (reducedMotion) {
      drawFrame(false);
      return () => ro.disconnect();
    }

    const tick = () => {
      if (!document.hidden) {
        drawFrame(true);
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={cn("block h-full w-full", className)}
    />
  );
}
