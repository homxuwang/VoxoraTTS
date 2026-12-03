"use client";

import { useId } from "react";
import { cn } from "@/lib/utils";

interface VoxoraLogoMarkProps {
  className?: string;
  size?: number;
  active?: boolean;
}

/**
 * Minimalist geometric acoustic brand mark for VoxoraTTS:
 * Deep obsidian-teal squircle with 7 symmetrical harmonic bars and a luminous mint-teal core.
 */
export function VoxoraLogoMark({
  className,
  size = 34,
  active = false,
}: VoxoraLogoMarkProps) {
  const uid = useId().replace(/:/g, "");
  const bgId = `vx-bg-${uid}`;
  const coreId = `vx-core-${uid}`;
  const glowId = `vx-glow-${uid}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className={cn("shrink-0 select-none", className)}
    >
      <defs>
        <linearGradient
          id={bgId}
          x1="6"
          y1="4"
          x2="58"
          y2="60"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#133332" />
          <stop offset="100%" stopColor="#0B1F1E" />
        </linearGradient>
        <linearGradient
          id={coreId}
          x1="32"
          y1="12"
          x2="32"
          y2="52"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#7DF9E4" />
          <stop offset="50%" stopColor="#2DD4BF" />
          <stop offset="100%" stopColor="#5EEAD4" />
        </linearGradient>
        <filter
          id={glowId}
          x="22"
          y="8"
          width="20"
          height="48"
          filterUnits="userSpaceOnUse"
          colorInterpolationFilters="sRGB"
        >
          <feGaussianBlur stdDeviation="2.2" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      <rect x="2" y="2" width="60" height="60" rx="16" fill={`url(#${bgId})`} />
      <rect
        x="2.75"
        y="2.75"
        width="58.5"
        height="58.5"
        rx="15.25"
        stroke="#2DD4BF"
        strokeOpacity="0.22"
        strokeWidth="1.5"
      />

      {/* Symmetrical harmonic bars — gently react on hover or when active */}
      <rect
        x="11.5"
        y="28.5"
        width="3.5"
        height="7"
        rx="1.75"
        fill="#FFFFFF"
        fillOpacity="0.9"
        className={cn(
          "origin-center transition-transform duration-300 group-hover:scale-y-125",
          active && "voxora-bar-1"
        )}
      />
      <rect
        x="17.75"
        y="23.5"
        width="3.5"
        height="17"
        rx="1.75"
        fill="#FFFFFF"
        fillOpacity="0.95"
        className={cn(
          "origin-center transition-transform duration-300 group-hover:scale-y-110",
          active && "voxora-bar-2"
        )}
      />
      <rect
        x="24"
        y="18.5"
        width="3.5"
        height="27"
        rx="1.75"
        fill="#FFFFFF"
        className={cn(
          "origin-center transition-transform duration-300 group-hover:scale-y-95",
          active && "voxora-bar-3"
        )}
      />
      <rect
        x="30.25"
        y="13"
        width="3.5"
        height="38"
        rx="1.75"
        fill={`url(#${coreId})`}
        filter={`url(#${glowId})`}
        className={cn(
          "origin-center transition-transform duration-300 group-hover:scale-y-105",
          active && "voxora-bar-4"
        )}
      />
      <rect
        x="36.5"
        y="18.5"
        width="3.5"
        height="27"
        rx="1.75"
        fill="#FFFFFF"
        className={cn(
          "origin-center transition-transform duration-300 group-hover:scale-y-95",
          active && "voxora-bar-3"
        )}
      />
      <rect
        x="42.75"
        y="23.5"
        width="3.5"
        height="17"
        rx="1.75"
        fill="#FFFFFF"
        fillOpacity="0.95"
        className={cn(
          "origin-center transition-transform duration-300 group-hover:scale-y-110",
          active && "voxora-bar-2"
        )}
      />
      <rect
        x="49"
        y="28.5"
        width="3.5"
        height="7"
        rx="1.75"
        fill="#FFFFFF"
        fillOpacity="0.9"
        className={cn(
          "origin-center transition-transform duration-300 group-hover:scale-y-125",
          active && "voxora-bar-1"
        )}
      />
    </svg>
  );
}
