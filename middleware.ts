import { NextResponse, type NextRequest } from "next/server";
import { getProductionSiteUrl, isProductionEnv } from "@/lib/env";

/**
 * Production SEO middleware:
 * 1. Redirects `http://` and `www.` to canonical `https://voxoratts.com` (HTTP 301) + HSTS.
 * 2. Redirects legacy `/blog/.../opengraph-image` routes (removed to prevent Worker 1102 503s)
 *    to static `/og-cover.png` (HTTP 301).
 * 3. Redirects duplicate Studio deep-link query URLs (`/?voice=X`, `/en?voice=X`, `/?tab=X`)
 *    to hash-fragment URLs (`/#voice=X`, `/en#voice=X`) with HTTP 301 so search engines
 *    consolidate all 250+ parameterized duplicates cleanly into `/` and `/en` while preserving
 *    exact voice pre-selection for human visitors.
 */
export function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname;

  const targetOrigin = isProductionEnv()
    ? getProductionSiteUrl()
    : request.nextUrl.origin;

  // 1. Legacy blog opengraph-image redirect -> static /og-cover.png
  if (/^(\/en)?\/blog\/[^/]+\/opengraph-image\/?$/.test(pathname)) {
    return NextResponse.redirect(`${targetOrigin}/og-cover.png`, 301);
  }

  // 2. Canonicalize duplicate Studio query params (?voice= / ?tab=) on / and /en to hash fragments
  const normalizedStudioPath = pathname === "/en/" ? "/en" : pathname;
  if (normalizedStudioPath === "/" || normalizedStudioPath === "/en") {
    const sp = request.nextUrl.searchParams;
    const voiceParam = sp.get("voice")?.trim();
    const tabParam = sp.get("tab")?.trim();

    if (voiceParam || tabParam) {
      const hashParts: string[] = [];
      if (voiceParam) hashParts.push(`voice=${encodeURIComponent(voiceParam)}`);
      if (tabParam) hashParts.push(`tab=${encodeURIComponent(tabParam)}`);

      const remaining = new URLSearchParams(sp);
      remaining.delete("voice");
      remaining.delete("tab");
      const remainingQuery = remaining.toString();

      const targetUrl = `${targetOrigin}${normalizedStudioPath}${remainingQuery ? `?${remainingQuery}` : ""}#${hashParts.join("&")}`;
      return NextResponse.redirect(targetUrl, 301);
    }
  }

  if (!isProductionEnv()) {
    return NextResponse.next();
  }

  let canonicalHost = "voxoratts.com";
  try {
    canonicalHost = new URL(getProductionSiteUrl()).host.toLowerCase();
  } catch {
    canonicalHost = "voxoratts.com";
  }

  const requestHost = (
    request.headers.get("x-forwarded-host") ||
    request.headers.get("host") ||
    request.nextUrl.host ||
    ""
  )
    .split(",")[0]
    .trim()
    .toLowerCase();

  const wwwHost = `www.${canonicalHost}`;
  const isTargetDomain =
    requestHost === canonicalHost || requestHost === wwwHost;

  if (!isTargetDomain) {
    return NextResponse.next();
  }

  const forwardedProto = (
    request.headers.get("x-forwarded-proto") ||
    request.nextUrl.protocol.replace(":", "") ||
    "https"
  )
    .split(",")[0]
    .trim()
    .toLowerCase();

  const needsHostRedirect = requestHost === wwwHost;
  const needsHttpsRedirect = forwardedProto === "http";

  if (needsHostRedirect || needsHttpsRedirect) {
    const destination = new URL(
      request.nextUrl.pathname + request.nextUrl.search,
      `https://${canonicalHost}`
    );
    return NextResponse.redirect(destination, 301);
  }

  const response = NextResponse.next();
  response.headers.set(
    "Strict-Transport-Security",
    "max-age=31536000; includeSubDomains"
  );
  return response;
}

export const config = {
  matcher: [
    /*
     * Run on pages and SEO routes while skipping static images, workers, and immutable chunks.
     */
    "/((?!_next/static|_next/image|workers/|.*\\.(?:png|jpg|jpeg|gif|svg|ico|webp|mjs|webmanifest)$).*)",
  ],
};
