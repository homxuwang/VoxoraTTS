import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

function readRepoFile(relPath) {
  return readFileSync(new URL(`../${relPath}`, import.meta.url), "utf8");
}

describe("static runtime safety regressions", () => {
  it("keeps DOM translation guard installed in ClientErrorMonitor", () => {
    const src = readRepoFile("components/ClientErrorMonitor.tsx");
    assert.match(src, /installDomTranslationGuard\(/);
  });

  it("wraps rotating badge text in HomeAnnouncementBanner inside a <span>", () => {
    const src = readRepoFile("components/HomeAnnouncementBanner.tsx");
    assert.match(src, /<span>\{current\.badge\[langKey\]\}<\/span>/);
  });

  it("reports fatal errors in both app/error.tsx and app/global-error.tsx", () => {
    const errSrc = readRepoFile("app/error.tsx");
    const globalErrSrc = readRepoFile("app/global-error.tsx");
    assert.match(errSrc, /reportClientError\(/);
    assert.match(globalErrSrc, /reportClientError\(/);
  });

  it("guards /api/tts/generate JSON parsing against non-JSON gateway responses", () => {
    const src = readRepoFile("components/StudioWorkspace.tsx");
    assert.match(src, /response\.json\(\)\.catch\(\(\) => \(\{\}\)\)/);
  });

  it("catches network errors in HistoryClient handleRefresh", () => {
    const src = readRepoFile("components/HistoryClient.tsx");
    assert.match(src, /fetch\("\/api\/history"\)[\s\S]*?catch\s*\{/);
  });

  it("requires authentication for Google TTS on the API route", () => {
    const src = readRepoFile("app/api/tts/generate/route.ts");
    assert.match(src, /const requiresAuth = isPaidProvider \|\| providerName === "google";/);
    assert.match(src, /if \(requiresAuth && !user\)[\s\S]*?code: "AUTH_REQUIRED"[\s\S]*?status: 401/);
  });

  it("gates Google TTS behind requiresAuth in StudioWorkspace while exempting browser-local models", () => {
    const src = readRepoFile("components/StudioWorkspace.tsx");
    assert.match(
      src,
      /const requiresAuth =\s*!isBrowserLocal && \(isPaidProvider \|\| provider === "google"\);/
    );
    assert.match(src, /if \(requiresAuth && !user\)\s*\{\s*openAuthModal\("register"/);
  });

  it("mounts GoogleAnalytics in RootLayout and validates GTM/GA4 ID formats", () => {
    const layoutSrc = readRepoFile("app/layout.tsx");
    const gaSrc = readRepoFile("components/GoogleAnalytics.tsx");
    assert.match(layoutSrc, /GTM-PJDRF9CB/);
    assert.match(layoutSrc, /<GoogleAnalytics[\s\S]*gtmId=\{gtmId\}[\s\S]*measurementId=\{gaMeasurementId\}/);
    assert.match(gaSrc, /GTM_CONTAINER_ID_REGEX/);
    assert.match(gaSrc, /GA_MEASUREMENT_ID_REGEX/);
  });
});
