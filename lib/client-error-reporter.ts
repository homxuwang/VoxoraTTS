"use client";

export type ClientErrorSeverity = "warning" | "error" | "fatal";

export type ClientErrorSource =
  | "window.error"
  | "unhandledrejection"
  | "react.error_boundary"
  | "tts.local"
  | "tts.cloud"
  | "tts.preview"
  | "audio.playback"
  | "resource.error"
  | "client.custom";

export interface ReportClientErrorInput {
  source: ClientErrorSource;
  severity?: ClientErrorSeverity;
  message: string;
  stack?: string;
  component?: string;
  voiceId?: string;
  provider?: string;
  metadata?: Record<string, string | number | boolean | null | undefined>;
}

const MAX_REPORTS_PER_SESSION = 15;
const DEDUPE_WINDOW_MS = 15_000;

let sessionReportCount = 0;
const recentFingerprints = new Map<string, number>();

const IGNORED_MESSAGE_PATTERNS = [
  /ResizeObserver loop/i,
  /^Script error\.?$/i,
  /AbortError/i,
  /The user aborted a request/i,
  /signal is aborted/i,
  /aborted without reason/i,
  /cancelled/i,
  /chrome-extension:\/\//i,
  /moz-extension:\/\//i,
  /safari-extension:\/\//i,
];

function shouldIgnoreError(message: string, stack?: string): boolean {
  const trimmed = message.trim();
  if (!trimmed) return true;
  if (IGNORED_MESSAGE_PATTERNS.some((re) => re.test(trimmed))) {
    return true;
  }
  if (
    stack &&
    /(chrome-extension|moz-extension|safari-extension|pagead2\.googlesyndication)/i.test(
      stack
    )
  ) {
    return true;
  }
  return false;
}

function redactClientText(value: string, maxLen: number): string {
  return value
    .replace(/\b(sk|tp|ttp|re|AIza)[A-Za-z0-9_-]{8,}\b/g, "$1-***")
    .replace(/Bearer\s+[A-Za-z0-9._-]{10,}/gi, "Bearer ***")
    .slice(0, maxLen);
}

export function extractErrorMessageAndStack(err: unknown): {
  message: string;
  stack?: string;
} {
  if (err instanceof Error) {
    return {
      message: err.message || err.name || "Unknown error",
      stack: err.stack,
    };
  }
  if (typeof err === "string") {
    return { message: err };
  }
  if (err && typeof err === "object") {
    const rec = err as Record<string, unknown>;
    const msg =
      typeof rec.message === "string"
        ? rec.message
        : typeof rec.error === "string"
          ? rec.error
          : JSON.stringify(rec).slice(0, 400);
    const stack = typeof rec.stack === "string" ? rec.stack : undefined;
    return { message: msg, stack };
  }
  return { message: String(err) };
}

/**
 * Reports a client-side error to `/api/errors/report` with deduplication,
 * noise filtering, and `sendBeacon` / `keepalive` delivery. Never throws.
 */
export function reportClientError(input: ReportClientErrorInput): void {
  if (typeof window === "undefined") return;
  if (process.env.NEXT_PUBLIC_STATIC_PREVIEW === "true") return;

  try {
    const rawMessage = redactClientText(input.message || "", 1200).trim();
    const rawStack = input.stack
      ? redactClientText(input.stack, 4000)
      : undefined;

    if (shouldIgnoreError(rawMessage, rawStack)) {
      return;
    }

    if (sessionReportCount >= MAX_REPORTS_PER_SESSION) {
      return;
    }

    const dedupeKey = `${input.source}|${input.component || ""}|${rawMessage.slice(0, 140)}`;
    const now = Date.now();
    const prevTs = recentFingerprints.get(dedupeKey);
    if (prevTs && now - prevTs < DEDUPE_WINDOW_MS) {
      return;
    }
    recentFingerprints.set(dedupeKey, now);
    sessionReportCount += 1;

    const payload = {
      source: input.source,
      severity: input.severity ?? "error",
      message: rawMessage,
      stack: rawStack,
      pageUrl: window.location.href.slice(0, 500),
      pagePath: window.location.pathname.slice(0, 240),
      component: input.component?.slice(0, 100),
      voiceId: input.voiceId?.slice(0, 120),
      provider: input.provider?.slice(0, 40),
      locale: (document.documentElement.lang || "zh").slice(0, 16),
      viewport: `${window.innerWidth}x${window.innerHeight}`,
      metadata: input.metadata ?? {},
    };

    const body = JSON.stringify(payload);
    if (
      typeof navigator !== "undefined" &&
      typeof navigator.sendBeacon === "function"
    ) {
      const blob = new Blob([body], { type: "application/json" });
      const sent = navigator.sendBeacon("/api/errors/report", blob);
      if (sent) return;
    }

    void fetch("/api/errors/report", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
      keepalive: true,
    }).catch(() => {
      // Never cascade error reporting failures
    });
  } catch {
    // Ignore reporter internal failures
  }
}
