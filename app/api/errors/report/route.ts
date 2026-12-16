import { createHash, randomUUID } from "crypto";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getSessionProfile } from "@/lib/auth/session";
import { insertClientErrorLog, isD1Configured } from "@/lib/db/d1";
import { getClientIp } from "@/lib/ratelimit";

const errorReportSchema = z.object({
  source: z
    .enum([
      "window.error",
      "unhandledrejection",
      "react.error_boundary",
      "tts.local",
      "tts.cloud",
      "tts.preview",
      "audio.playback",
      "resource.error",
      "client.custom",
    ])
    .default("client.custom"),
  severity: z.enum(["warning", "error", "fatal"]).default("error"),
  message: z.string().trim().min(1).max(1500),
  stack: z.string().max(5000).optional(),
  pageUrl: z.string().max(600).optional(),
  pagePath: z.string().max(240).optional(),
  component: z.string().max(120).optional(),
  voiceId: z.string().max(120).optional(),
  provider: z.string().max(40).optional(),
  locale: z.string().max(20).optional(),
  viewport: z.string().max(32).optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

// Lightweight per-isolate rate limiter (30 reports / 5 min per IP hash)
const RATE_WINDOW_MS = 5 * 60 * 1000;
const MAX_REPORTS_PER_WINDOW = 30;
const ipBuckets = new Map<string, { count: number; resetAt: number }>();

function checkIpRateLimit(ipKey: string): boolean {
  const now = Date.now();
  const bucket = ipBuckets.get(ipKey);
  if (!bucket || now > bucket.resetAt) {
    ipBuckets.set(ipKey, { count: 1, resetAt: now + RATE_WINDOW_MS });
    if (ipBuckets.size > 1000) {
      // Prune expired entries occasionally
      for (const [k, v] of ipBuckets.entries()) {
        if (now > v.resetAt) ipBuckets.delete(k);
      }
    }
    return true;
  }
  if (bucket.count >= MAX_REPORTS_PER_WINDOW) {
    return false;
  }
  bucket.count += 1;
  return true;
}

function redactServerSide(text: string): string {
  return text
    .replace(/\b(sk|tp|ttp|re|AIza)[A-Za-z0-9_-]{8,}\b/g, "$1-***REDACTED***")
    .replace(/Bearer\s+[A-Za-z0-9._-]{10,}/gi, "Bearer ***REDACTED***");
}

function buildFingerprint(
  source: string,
  component: string | null,
  message: string
): string {
  // Strip dynamic UUIDs / hex IDs / timestamps so identical errors group cleanly
  const normalized = message
    .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, "<uuid>")
    .replace(/\b\d{4,}\b/g, "<num>")
    .slice(0, 180)
    .toLowerCase();
  return createHash("sha256")
    .update(`${source}|${component ?? ""}|${normalized}`)
    .digest("hex")
    .slice(0, 16);
}

export async function POST(request: NextRequest) {
  try {
    const body: unknown = await request.json().catch(() => null);
    const parsed = errorReportSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid error report payload.",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const clientIp = getClientIp(request.headers);
    const clientIpHash = clientIp
      ? createHash("sha256")
          .update(`voxora-err:${clientIp}`)
          .digest("hex")
          .slice(0, 32)
      : "unknown";

    if (!checkIpRateLimit(clientIpHash)) {
      return NextResponse.json(
        { ok: true, throttled: true },
        { status: 202, headers: { "Cache-Control": "no-store" } }
      );
    }

    const data = parsed.data;
    const message = redactServerSide(data.message).slice(0, 1200);
    const stack = data.stack ? redactServerSide(data.stack).slice(0, 4500) : null;
    const component = data.component?.trim() || null;
    const fingerprint = buildFingerprint(data.source, component, message);

    const profile = await getSessionProfile().catch(() => null);
    const userAgent = (request.headers.get("user-agent") || "").slice(0, 300) || null;
    const id = randomUUID();

    const safeMetadata: Record<string, unknown> = {};
    if (data.metadata) {
      const entries = Object.entries(data.metadata).slice(0, 20);
      for (const [k, v] of entries) {
        if (typeof v === "string") {
          safeMetadata[k.slice(0, 60)] = redactServerSide(v).slice(0, 400);
        } else if (
          typeof v === "number" ||
          typeof v === "boolean" ||
          v === null
        ) {
          safeMetadata[k.slice(0, 60)] = v;
        }
      }
    }

    if (await isD1Configured()) {
      await insertClientErrorLog({
        id,
        fingerprint,
        source: data.source,
        severity: data.severity,
        message,
        stack,
        pageUrl: data.pageUrl ?? null,
        pagePath: data.pagePath ?? null,
        component,
        voiceId: data.voiceId ?? null,
        provider: data.provider ?? null,
        locale: data.locale ?? null,
        userId: profile?.id ?? null,
        userEmail: profile?.email ?? null,
        userAgent,
        viewport: data.viewport ?? null,
        clientIpHash: clientIpHash === "unknown" ? null : clientIpHash,
        metadata: safeMetadata,
      });
    } else {
      console.warn("[api/errors/report] D1 not configured; client error:", {
        id,
        source: data.source,
        severity: data.severity,
        message,
      });
    }

    return NextResponse.json(
      { ok: true, id, fingerprint },
      { status: 202, headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("[api/errors/report] POST failed:", error);
    return NextResponse.json(
      { error: "Failed to record error report." },
      { status: 500 }
    );
  }
}
