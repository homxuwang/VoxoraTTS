"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { useAuth } from "./AuthProvider";
import { cn } from "@/lib/utils";

declare global {
  interface Window {
    adsbygoogle?: unknown[];
  }
}

export interface AdSlotProps {
  /** Logical placement key */
  placement: "banner" | "sidebar";
  /** AdSense slot ID override (defaults to env vars) */
  slotId?: string;
  className?: string;
}

/**
 * Policy-compliant Google AdSense display slot.
 * - Automatically hidden for authenticated Pro subscribers (`tier === "pro"`).
 * - Always clearly labeled "Advertisement" and positioned well away from
 *   interactive buttons/controls to prevent accidental clicks.
 * - Never incentivizes or forces ad interaction.
 */
export function AdSlot({ placement, slotId, className }: AdSlotProps) {
  const { profile } = useAuth();
  const pushedRef = useRef(false);

  const clientId = process.env.NEXT_PUBLIC_ADSENSE_CLIENT_ID;
  const resolvedSlotId =
    slotId ??
    (placement === "banner"
      ? process.env.NEXT_PUBLIC_ADSENSE_SLOT_TOP
      : process.env.NEXT_PUBLIC_ADSENSE_SLOT_SIDEBAR);

  const isProUser = profile?.tier === "pro";

  useEffect(() => {
    if (isProUser || !clientId || !resolvedSlotId || pushedRef.current) {
      return;
    }

    try {
      window.adsbygoogle = window.adsbygoogle || [];
      window.adsbygoogle.push({});
      pushedRef.current = true;
    } catch {
      // Ignore AdSense push errors when adblockers or local dev environments block scripts
    }
  }, [isProUser, clientId, resolvedSlotId]);

  if (isProUser) {
    return null;
  }

  return (
    <aside
      aria-label="Advertisement"
      className={cn(
        "rounded-xl border border-stone-200/90 bg-stone-100/70 p-3 text-center",
        className
      )}
    >
      <div className="mb-2 flex items-center justify-between px-1 text-[11px] font-medium uppercase tracking-wider text-stone-500">
        <span>Advertisement</span>
        <Link
          href="/pricing"
          className="normal-case tracking-normal text-stone-500 underline decoration-stone-300 underline-offset-2 hover:text-stone-800"
        >
          Remove ads with Pro
        </Link>
      </div>

      {clientId && resolvedSlotId ? (
        <div
          className={cn(
            "flex items-center justify-center overflow-hidden rounded-lg bg-white",
            placement === "banner" ? "min-h-[90px]" : "min-h-[250px]"
          )}
        >
          <ins
            className="adsbygoogle block w-full"
            style={{ display: "block" }}
            data-ad-client={clientId}
            data-ad-slot={resolvedSlotId}
            data-ad-format={placement === "banner" ? "horizontal" : "rectangle"}
            data-full-width-responsive="true"
          />
        </div>
      ) : (
        <div
          className={cn(
            "flex flex-col items-center justify-center rounded-lg border border-dashed border-stone-300/90 bg-white/75 px-4 text-stone-500",
            placement === "banner" ? "min-h-[90px] py-3" : "min-h-[200px] py-6"
          )}
        >
          <p className="text-xs font-medium text-stone-600">
            Google AdSense Compliant Display Slot (
            {placement === "banner" ? "Responsive Banner" : "Sidebar Rectangle"})
          </p>
          <p className="mt-1 text-[11px] text-stone-400">
            Configure <code className="font-mono">NEXT_PUBLIC_ADSENSE_CLIENT_ID</code> to serve live ads for free-tier traffic.
          </p>
        </div>
      )}
    </aside>
  );
}
