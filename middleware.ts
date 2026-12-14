import { NextResponse, type NextRequest } from "next/server";
import { getProductionSiteUrl, isProductionEnv } from "@/lib/env";

/**
 * Canonical host & HTTPS enforcement for production SEO:
 * - Redirects `http://voxoratts.com`, `http://www.voxoratts.com`, and
 *   `https://www.voxoratts.com` with HTTP 301 to `https://voxoratts.com`.
 * - Adds HSTS header on HTTPS responses for the canonical production domain.
 * - Never interferes with localhost, staging, or preview `workers.dev` hosts.
 */
export function middleware(request: NextRequest) {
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
    const destination = new URL(request.nextUrl.pathname + request.nextUrl.search, `https://${canonicalHost}`);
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
     * Run on all pages and SEO endpoints while skipping immutable Next.js static chunks.
     */
    "/((?!_next/static|_next/image).*)",
  ],
};
