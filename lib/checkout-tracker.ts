"use client";

import { useCallback, useEffect, useRef } from "react";
import { trackEvent } from "@/components/GoogleAnalytics";
import type { CheckoutEventType } from "@/lib/db/checkout-events";

function generateVisitId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `v_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

function computeScrollDepth(): number {
  if (typeof window === "undefined" || typeof document === "undefined") return 0;
  const doc = document.documentElement;
  const scrollable = doc.scrollHeight - window.innerHeight;
  if (scrollable <= 0) return 100;
  return Math.max(0, Math.min(100, Math.round((window.scrollY / scrollable) * 100)));
}

/**
 * Tracks checkout hesitation & drop-off signals on `/pricing` and `/dubbing`:
 * - `page_view`, `section_view` (any element with `data-track-section="name"`),
 * - `plan_hover` (>= 1.5s hover on a plan card),
 * - `cta_click`, `auth_gate`, `credits_insufficient`, `payment_toggle`,
 * - `form_start`, `form_field`, `checkout_redirect`, `checkout_canceled`, `checkout_success`,
 * - `page_exit` via `navigator.sendBeacon` with dwell time & max scroll depth.
 */
export function useCheckoutTracker(pagePath: string, isAuthenticated: boolean) {
  const sessionIdRef = useRef<string>("");
  const startedAtRef = useRef<number>(0);
  const maxScrollRef = useRef<number>(0);
  const authRef = useRef<boolean>(isAuthenticated);
  const exitSentRef = useRef<boolean>(false);
  const seenSectionsRef = useRef<Set<string>>(new Set());
  const hoveredTargetsRef = useRef<Set<string>>(new Set());
  const hoverTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const formStartedRef = useRef<boolean>(false);

  authRef.current = isAuthenticated;

  const sendPayload = useCallback(
    (
      eventType: CheckoutEventType,
      target?: string | null,
      metadata?: Record<string, unknown>,
      useBeacon = false
    ) => {
      if (typeof window === "undefined") return;
      if (!sessionIdRef.current) sessionIdRef.current = generateVisitId();
      if (!startedAtRef.current) startedAtRef.current = Date.now();

      const dwellMs = Math.max(0, Date.now() - startedAtRef.current);
      const scrollDepth = Math.max(maxScrollRef.current, computeScrollDepth());
      maxScrollRef.current = scrollDepth;

      const body = JSON.stringify({
        sessionId: sessionIdRef.current,
        pagePath,
        eventType,
        target: target ?? null,
        dwellMs,
        scrollDepth,
        isAuthenticated: authRef.current,
        metadata: metadata ?? {},
      });

      // Mirror key signals to GA4 as well
      if (eventType !== "page_view" && eventType !== "section_view") {
        trackEvent(`checkout_${eventType}`, {
          page_path: pagePath,
          target: target ?? "",
          dwell_sec: Math.round(dwellMs / 1000),
          scroll_depth: scrollDepth,
          is_authenticated: authRef.current,
        });
      }

      if (useBeacon && typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
        try {
          const blob = new Blob([body], { type: "application/json" });
          navigator.sendBeacon("/api/analytics/checkout", blob);
          return;
        } catch {
          // fall through to fetch
        }
      }

      fetch("/api/analytics/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body,
        keepalive: useBeacon,
      }).catch(() => {});
    },
    [pagePath]
  );

  useEffect(() => {
    if (typeof window === "undefined") return;
    sessionIdRef.current = generateVisitId();
    startedAtRef.current = Date.now();
    maxScrollRef.current = computeScrollDepth();
    exitSentRef.current = false;
    seenSectionsRef.current = new Set();
    hoveredTargetsRef.current = new Set();
    formStartedRef.current = false;

    sendPayload("page_view");

    const onScroll = () => {
      const d = computeScrollDepth();
      if (d > maxScrollRef.current) maxScrollRef.current = d;
    };
    window.addEventListener("scroll", onScroll, { passive: true });

    // Observe elements marked with data-track-section
    let observer: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== "undefined") {
      observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (!entry.isIntersecting) continue;
            const name = (entry.target as HTMLElement).dataset.trackSection;
            if (!name || seenSectionsRef.current.has(name)) continue;
            seenSectionsRef.current.add(name);
            sendPayload("section_view", name);
          }
        },
        { threshold: 0.25 }
      );
      document.querySelectorAll<HTMLElement>("[data-track-section]").forEach((el) => {
        observer?.observe(el);
      });
    }

    const emitExit = () => {
      if (exitSentRef.current) return;
      exitSentRef.current = true;
      sendPayload("page_exit", null, {}, true);
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") emitExit();
    };
    window.addEventListener("pagehide", emitExit);
    document.addEventListener("visibilitychange", onVisibility);

    const timers = hoverTimersRef.current;
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pagehide", emitExit);
      document.removeEventListener("visibilitychange", onVisibility);
      observer?.disconnect();
      for (const t of timers.values()) clearTimeout(t);
      timers.clear();
    };
  }, [sendPayload]);

  const track = useCallback(
    (eventType: CheckoutEventType, target?: string | null, metadata?: Record<string, unknown>) => {
      sendPayload(eventType, target, metadata, false);
    },
    [sendPayload]
  );

  const onHoverStart = useCallback(
    (target: string) => {
      if (hoveredTargetsRef.current.has(target)) return;
      if (hoverTimersRef.current.has(target)) return;
      const timer = setTimeout(() => {
        hoverTimersRef.current.delete(target);
        if (hoveredTargetsRef.current.has(target)) return;
        hoveredTargetsRef.current.add(target);
        sendPayload("plan_hover", target);
      }, 1500);
      hoverTimersRef.current.set(target, timer);
    },
    [sendPayload]
  );

  const onHoverEnd = useCallback((target: string) => {
    const timer = hoverTimersRef.current.get(target);
    if (timer) {
      clearTimeout(timer);
      hoverTimersRef.current.delete(target);
    }
  }, []);

  const trackFieldFocus = useCallback(
    (fieldName: string) => {
      if (!formStartedRef.current) {
        formStartedRef.current = true;
        sendPayload("form_start", fieldName);
      } else {
        sendPayload("form_field", fieldName);
      }
    },
    [sendPayload]
  );

  return { track, onHoverStart, onHoverEnd, trackFieldFocus };
}
