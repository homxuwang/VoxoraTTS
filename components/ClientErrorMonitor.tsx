"use client";

import { useEffect } from "react";
import {
  extractErrorMessageAndStack,
  reportClientError,
} from "@/lib/client-error-reporter";
import { installDomTranslationGuard } from "@/lib/dom-translation-guard";

// Install immediately on client module evaluation so hydration and early
// effects are protected against browser-translation DOM mutations.
if (typeof window !== "undefined") {
  installDomTranslationGuard();
}

/**
 * Global browser-side error monitor mounted once in RootLayout.
 * Captures uncaught runtime exceptions, unhandled promise rejections,
 * and first-party script/worker resource loading failures without affecting SSR caching.
 */
export function ClientErrorMonitor() {
  useEffect(() => {
    installDomTranslationGuard();
    const handleWindowError = (event: ErrorEvent) => {
      const target = event.target;
      // Resource loading error (script / link / audio)
      if (
        target &&
        target !== window &&
        target instanceof HTMLElement &&
        (target.tagName === "SCRIPT" || target.tagName === "LINK")
      ) {
        const resUrl =
          (target as HTMLScriptElement).src ||
          (target as HTMLLinkElement).href ||
          "";
        // Only track same-origin assets to avoid third-party ad/tracker noise
        if (resUrl && resUrl.startsWith(window.location.origin)) {
          reportClientError({
            source: "resource.error",
            severity: "warning",
            message: `Failed to load ${target.tagName.toLowerCase()}: ${resUrl}`,
            metadata: { tagName: target.tagName, resourceUrl: resUrl },
          });
        }
        return;
      }

      const { message, stack } = event.error
        ? extractErrorMessageAndStack(event.error)
        : { message: event.message || "Uncaught window error", stack: undefined };

      reportClientError({
        source: "window.error",
        severity: "error",
        message,
        stack,
        metadata: {
          filename: event.filename || undefined,
          lineno: event.lineno || undefined,
          colno: event.colno || undefined,
        },
      });
    };

    const handleUnhandledRejection = (event: PromiseRejectionEvent) => {
      if (
        event.reason &&
        typeof event.reason === "object" &&
        "name" in event.reason &&
        (event.reason as { name?: unknown }).name === "AbortError"
      ) {
        return;
      }
      const { message, stack } = extractErrorMessageAndStack(event.reason);
      reportClientError({
        source: "unhandledrejection",
        severity: "error",
        message,
        stack,
      });
    };

    window.addEventListener("error", handleWindowError, true);
    window.addEventListener("unhandledrejection", handleUnhandledRejection);

    return () => {
      window.removeEventListener("error", handleWindowError, true);
      window.removeEventListener("unhandledrejection", handleUnhandledRejection);
    };
  }, []);

  return null;
}
