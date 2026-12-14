"use client";

import Script from "next/script";
import { useAuth } from "./AuthProvider";

/**
 * Loads Google AdSense on the client only after confirming the visitor is not
 * a Pro subscriber, keeping RootLayout free of `cookies()` so public SEO pages
 * can be statically prerendered and edge-cached.
 */
export function AdSenseLoader({
  clientId,
  enabled,
}: {
  clientId?: string;
  enabled: boolean;
}) {
  const { profile, loading } = useAuth();

  if (!enabled || !clientId) return null;
  if (loading || profile?.tier === "pro") return null;

  return (
    <Script
      async
      strategy="afterInteractive"
      src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${clientId}`}
      crossOrigin="anonymous"
    />
  );
}
