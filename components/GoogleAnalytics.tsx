"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import Script from "next/script";

const GA_MEASUREMENT_ID_REGEX = /^G-[A-Z0-9]+$/i;
const GTM_CONTAINER_ID_REGEX = /^GTM-[A-Z0-9]+$/i;

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

function enqueueGtag(..._args: unknown[]): void {
  void _args;
  window.dataLayer = window.dataLayer || [];
  // gtag.js specifically inspects Arguments objects (not plain Arrays).
  // eslint-disable-next-line prefer-rest-params
  window.dataLayer.push(arguments);
}

/**
 * Sends a custom Google Analytics 4 event when gtag / GTM is loaded.
 * Safe no-op during SSR, staging, or when analytics is not configured.
 */
export function trackEvent(
  eventName: string,
  params?: Record<string, string | number | boolean>
): void {
  if (typeof window === "undefined") return;
  if (typeof window.gtag === "function") {
    window.gtag("event", eventName, params);
    return;
  }
  if (Array.isArray(window.dataLayer)) {
    window.dataLayer.push({ event: eventName, ...params });
  }
}

/**
 * Loads Google Tag Manager (GTM-*) and/or Google Analytics 4 (G-*) on the
 * client after hydration, and tracks Next.js App Router client-side route
 * transitions without `useSearchParams()` so public SEO routes remain
 * statically prerenderable and edge-cached.
 */
export function GoogleAnalytics({
  gtmId,
  measurementId,
  enabled,
}: {
  gtmId?: string;
  measurementId?: string;
  enabled: boolean;
}) {
  const pathname = usePathname();
  const isFirstRender = useRef(true);

  const isAdminPath = Boolean(pathname && pathname.startsWith("/admin"));

  const safeGtmId =
    enabled && !isAdminPath && gtmId && GTM_CONTAINER_ID_REGEX.test(gtmId.trim())
      ? gtmId.trim()
      : null;
  const safeGaId =
    enabled &&
    !isAdminPath &&
    measurementId &&
    GA_MEASUREMENT_ID_REGEX.test(measurementId.trim())
      ? measurementId.trim()
      : null;

  useEffect(() => {
    if (isAdminPath || (!safeGtmId && !safeGaId) || typeof window === "undefined") {
      return;
    }

    const search = window.location.search || "";
    const pagePath = `${pathname || "/"}${search}`;
    const payload = {
      page_path: pagePath,
      page_location: window.location.href,
      page_title: document.title,
    };

    // Direct GA4 measurement ID uses `send_page_view: false`, so report every render.
    if (safeGaId) {
      const send = typeof window.gtag === "function" ? window.gtag : enqueueGtag;
      send("event", "page_view", payload);
      isFirstRender.current = false;
      return;
    }

    // For GTM-only mode, GTM's own container initialization handles the initial
    // landing page view; push virtual page_view events on subsequent SPA navigations.
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }

    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({ event: "page_view", ...payload });
  }, [isAdminPath, pathname, safeGtmId, safeGaId]);

  if (isAdminPath || (!safeGtmId && !safeGaId)) return null;

  return (
    <>
      {safeGtmId && (
        <>
          <Script
            id="google-tag-manager-init"
            strategy="afterInteractive"
            dangerouslySetInnerHTML={{
              __html: `
                window.dataLayer = window.dataLayer || [];
                function gtag(){dataLayer.push(arguments);}
                window.gtag = gtag;
                window.dataLayer.push({'gtm.start': new Date().getTime(), event: 'gtm.js'});
                gtag('js', new Date());
              `,
            }}
          />
          <Script
            id="google-tag-manager-src"
            async
            strategy="afterInteractive"
            src={`https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(safeGtmId)}`}
          />
        </>
      )}

      {safeGaId && (
        <>
          <Script
            id="google-analytics-src"
            strategy="afterInteractive"
            src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(safeGaId)}`}
          />
          <Script
            id="google-analytics-init"
            strategy="afterInteractive"
            dangerouslySetInnerHTML={{
              __html: `
                window.dataLayer = window.dataLayer || [];
                function gtag(){dataLayer.push(arguments);}
                window.gtag = gtag;
                gtag('js', new Date());
                gtag('config', '${safeGaId}', { send_page_view: false });
              `,
            }}
          />
        </>
      )}
    </>
  );
}
