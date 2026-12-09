import { type NextRequest } from "next/server";

const HF_MODEL_BASE =
  "https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX/resolve/main";
const CDN_BASES = [
  "https://cdn.jsdelivr.net/npm",
  "https://unpkg.com",
] as const;

const ALLOWED_HF_PATTERNS = [
  /^config\.json$/,
  /^tokenizer\.json$/,
  /^tokenizer_config\.json$/,
  /^onnx\/[a-zA-Z0-9._-]+\.onnx$/,
  /^voices\/[a-z0-9_]+\.bin$/,
];

const ALLOWED_CDN_PATTERNS = [
  /^kokoro-js@1\.2\.1\/dist\/[a-zA-Z0-9._-]+$/,
  /^@huggingface\/transformers@3\.5\.1\/dist\/[a-zA-Z0-9._-]+$/,
];

function isSafeRelativePath(relPath: string): boolean {
  if (!relPath || relPath.startsWith("/") || relPath.includes("\\")) {
    return false;
  }
  const segments = relPath.split("/");
  return segments.every((seg) => seg.length > 0 && seg !== "." && seg !== "..");
}

function inferContentType(relPath: string, upstreamType: string | null): string {
  const lower = relPath.toLowerCase();
  if (lower.endsWith(".mjs") || lower.endsWith(".js")) {
    return "application/javascript; charset=utf-8";
  }
  if (lower.endsWith(".wasm")) {
    return "application/wasm";
  }
  if (lower.endsWith(".json")) {
    return "application/json; charset=utf-8";
  }
  if (lower.endsWith(".onnx") || lower.endsWith(".bin")) {
    return "application/octet-stream";
  }
  return upstreamType || "application/octet-stream";
}

function buildUpstreamHeaders(request: NextRequest): Headers {
  const headers = new Headers();
  const range = request.headers.get("range");
  if (range) {
    headers.set("range", range);
  }
  return headers;
}

function buildResponseHeaders(
  upstream: Response,
  relPath: string
): Headers {
  const headers = new Headers();
  headers.set(
    "Content-Type",
    inferContentType(relPath, upstream.headers.get("content-type"))
  );
  headers.set("Cache-Control", "public, max-age=31536000, immutable");
  headers.set("X-Content-Type-Options", "nosniff");

  const passthroughHeaders = [
    "content-length",
    "content-range",
    "accept-ranges",
    "etag",
    "x-linked-size",
  ];
  for (const name of passthroughHeaders) {
    const val = upstream.headers.get(name);
    if (val) {
      headers.set(name, val);
    }
  }
  if (!headers.has("x-linked-size")) {
    const contentLength = upstream.headers.get("content-length");
    if (contentLength) {
      headers.set("x-linked-size", contentLength);
    }
  }
  return headers;
}

async function handleProxy(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> },
  method: "GET" | "HEAD"
): Promise<Response> {
  const { path: segments } = await context.params;
  if (!Array.isArray(segments) || segments.length < 2) {
    return new Response("Not Found", { status: 404 });
  }

  const [scope, ...rest] = segments;
  const relPath = rest.join("/");
  if (!isSafeRelativePath(relPath)) {
    return new Response("Forbidden", { status: 403 });
  }

  const upstreamHeaders = buildUpstreamHeaders(request);

  if (scope === "hf") {
    const allowed = ALLOWED_HF_PATTERNS.some((pattern) =>
      pattern.test(relPath)
    );
    if (!allowed) {
      return new Response("Forbidden", { status: 403 });
    }

    const targetUrl = `${HF_MODEL_BASE}/${relPath}`;
    try {
      const upstream = await fetch(targetUrl, {
        method,
        headers: upstreamHeaders,
        redirect: "follow",
      });
      if (!upstream.ok && upstream.status !== 206) {
        return new Response(`Upstream error (${upstream.status})`, {
          status: upstream.status >= 500 ? 502 : upstream.status,
        });
      }
      return new Response(method === "HEAD" ? null : upstream.body, {
        status: upstream.status,
        headers: buildResponseHeaders(upstream, relPath),
      });
    } catch {
      return new Response("Failed to fetch model asset from upstream", {
        status: 502,
      });
    }
  }

  if (scope === "cdn") {
    const allowed = ALLOWED_CDN_PATTERNS.some((pattern) =>
      pattern.test(relPath)
    );
    if (!allowed) {
      return new Response("Forbidden", { status: 403 });
    }

    let lastStatus = 502;
    for (const base of CDN_BASES) {
      try {
        const upstream = await fetch(`${base}/${relPath}`, {
          method,
          headers: upstreamHeaders,
          redirect: "follow",
        });
        if (upstream.ok || upstream.status === 206) {
          return new Response(method === "HEAD" ? null : upstream.body, {
            status: upstream.status,
            headers: buildResponseHeaders(upstream, relPath),
          });
        }
        lastStatus = upstream.status >= 500 ? 502 : upstream.status;
      } catch {
        lastStatus = 502;
      }
    }

    return new Response("Failed to fetch runtime asset from CDN", {
      status: lastStatus,
    });
  }

  return new Response("Not Found", { status: 404 });
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> }
): Promise<Response> {
  return handleProxy(request, context, "GET");
}

export async function HEAD(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> }
): Promise<Response> {
  return handleProxy(request, context, "HEAD");
}
