import { NextRequest, NextResponse } from "next/server";
import { extractAudioR2KeyFromUrl, getAudioFromR2 } from "@/lib/r2";

function sanitizeDownloadFilename(raw: string | null): string {
  const cleaned = (raw || "voxora-tts.mp3")
    .replace(/[\r\n"]/g, "")
    .replace(/[^a-zA-Z0-9._-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^[-.]+/, "")
    .slice(0, 120);

  if (!cleaned) return "voxora-tts.mp3";
  return /\.mp3$/i.test(cleaned) ? cleaned : `${cleaned}.mp3`;
}

/**
 * Same-origin MP3 attachment download endpoint (`GET /api/tts/download`).
 *
 * Browsers ignore the HTML5 `<a download>` attribute on cross-origin R2 URLs
 * and open an inline audio player in a new tab instead. This endpoint validates
 * the requested R2 object key (preventing SSRF/traversal), reads the MP3 directly
 * from Cloudflare R2 via the zero-egress `AUDIO_BUCKET` binding, and returns it
 * with `Content-Disposition: attachment` so every browser immediately saves the file.
 */
export async function GET(request: NextRequest) {
  const rawUrl =
    request.nextUrl.searchParams.get("url") ||
    request.nextUrl.searchParams.get("key") ||
    "";
  const filename = sanitizeDownloadFilename(
    request.nextUrl.searchParams.get("filename")
  );

  const r2Key = extractAudioR2KeyFromUrl(rawUrl);
  if (!r2Key) {
    return NextResponse.json(
      { error: "Invalid audio download target." },
      { status: 400 }
    );
  }

  let audioBody: ArrayBuffer | null = null;
  let contentType = "audio/mpeg";

  // 1. Primary path: read directly from Cloudflare R2 binding (or S3 fallback)
  const fromR2 = await getAudioFromR2(r2Key);
  if (fromR2) {
    audioBody = fromR2.body;
    contentType = fromR2.contentType;
  } else if (process.env.R2_PUBLIC_URL) {
    // 2. Local dev fallback when R2 S3 credentials are unset, strictly pinned to R2_PUBLIC_URL + validated key
    const publicBase = process.env.R2_PUBLIC_URL.trim().replace(/\/+$/, "");
    try {
      const upstream = await fetch(`${publicBase}/${r2Key}`);
      if (upstream.ok) {
        audioBody = await upstream.arrayBuffer();
        contentType = upstream.headers.get("content-type") || "audio/mpeg";
      }
    } catch {
      // Handled below as 404
    }
  }

  if (!audioBody) {
    return NextResponse.json(
      { error: "Audio file not found or has expired." },
      { status: 404 }
    );
  }

  return new NextResponse(audioBody, {
    status: 200,
    headers: {
      "Content-Type": contentType,
      "Content-Length": String(audioBody.byteLength),
      "Content-Disposition": `attachment; filename="${filename}"; filename*=UTF-8''${encodeURIComponent(filename)}`,
      "Cache-Control": "private, max-age=3600",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
