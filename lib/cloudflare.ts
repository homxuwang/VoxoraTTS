import { getCloudflareContext } from "@opennextjs/cloudflare";

/** Minimal runtime interfaces for Cloudflare D1, R2, and KV bindings */
export interface D1PreparedStatementLike {
  bind(...values: unknown[]): D1PreparedStatementLike;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<{
    results: T[];
    success: boolean;
    meta?: { changes?: number };
  }>;
  run(): Promise<{
    success: boolean;
    meta?: { changes?: number };
  }>;
}

export interface D1DatabaseLike {
  prepare(query: string): D1PreparedStatementLike;
  batch<T = Record<string, unknown>>(
    statements: D1PreparedStatementLike[]
  ): Promise<Array<{ results: T[]; success: boolean; meta?: { changes?: number } }>>;
}

export interface R2ObjectBodyLike {
  arrayBuffer(): Promise<ArrayBuffer>;
  httpMetadata?: {
    contentType?: string;
    cacheControl?: string;
  };
}

export interface R2BucketLike {
  get(key: string): Promise<R2ObjectBodyLike | null>;
  put(
    key: string,
    value: ReadableStream | ArrayBuffer | ArrayBufferView | string | null | Blob,
    options?: {
      httpMetadata?: {
        contentType?: string;
        cacheControl?: string;
      };
      customMetadata?: Record<string, string>;
    }
  ): Promise<unknown>;
}

export interface KVNamespaceLike {
  get(key: string): Promise<string | null>;
  put(
    key: string,
    value: string,
    options?: { expirationTtl?: number }
  ): Promise<void>;
}

export interface SendEmailBindingLike {
  send(message: {
    from: string;
    to: string | string[];
    subject: string;
    html?: string;
    text?: string;
  }): Promise<unknown>;
}

export interface VoxoraCloudflareEnv {
  DB?: D1DatabaseLike;
  AUDIO_BUCKET?: R2BucketLike;
  TTS_CACHE?: KVNamespaceLike;
  EMAIL?: SendEmailBindingLike;
}

/**
 * Safely retrieves Cloudflare Workers bindings when running on Cloudflare Workers
 * or `wrangler dev`. Returns null during static build or plain `next dev`.
 */
export async function getCloudflareBindings(): Promise<VoxoraCloudflareEnv | null> {
  if (process.env.GITHUB_PAGES === "true") {
    return null;
  }

  try {
    const ctx = await getCloudflareContext({ async: true });
    return (ctx?.env as unknown as VoxoraCloudflareEnv) ?? null;
  } catch {
    return null;
  }
}

/**
 * Schedules a non-blocking background task on Cloudflare Workers via `ctx.waitUntil`
 * so alert emails / telemetry finish reliably after the HTTP response is returned.
 * Falls back to awaiting/catching safely outside Workers.
 */
export async function runInBackground(task: Promise<unknown>): Promise<void> {
  const safeTask = task.catch((err) => {
    console.warn("[cloudflare] Background task error:", err);
  });

  if (process.env.GITHUB_PAGES !== "true") {
    try {
      const ctx = await getCloudflareContext({ async: true });
      if (ctx?.ctx && typeof ctx.ctx.waitUntil === "function") {
        ctx.ctx.waitUntil(safeTask);
        return;
      }
    } catch {
      // Fallback below when outside Cloudflare Workers runtime
    }
  }

  await safeTask;
}

