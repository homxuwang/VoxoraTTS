#!/usr/bin/env node
/**
 * Notifies IndexNow (Bing, Yandex, Seznam, Naver — and indirectly ChatGPT Search)
 * about newly published or updated VoxoraTTS pages.
 *
 * Usage:
 *   INDEXNOW_KEY=<your-hex-key> node scripts/notify-indexnow.mjs [url1 url2 ...]
 *
 * Note: Ensure `public/<INDEXNOW_KEY>.txt` exists (containing the exact key text)
 * or set `INDEXNOW_KEY_LOCATION` to the hosted verification file URL.
 */

const SITE_URL = (process.env.NEXT_PUBLIC_APP_URL?.trim() || "https://voxoratts.com").replace(/\/+$/, "");

export async function submitIndexNow(urls = []) {
  const key = process.env.INDEXNOW_KEY?.trim();
  if (!key) {
    console.log("ℹ️  INDEXNOW_KEY not set; skipping IndexNow notification.");
    return { skipped: true };
  }

  const host = new URL(SITE_URL).host;
  const keyLocation =
    process.env.INDEXNOW_KEY_LOCATION?.trim() || `${SITE_URL}/${key}.txt`;

  const urlList = Array.from(
    new Set(
      (urls.length > 0
        ? urls
        : [
            `${SITE_URL}/`,
            `${SITE_URL}/en`,
            `${SITE_URL}/blog`,
            `${SITE_URL}/en/blog`,
            `${SITE_URL}/voices`,
            `${SITE_URL}/en/voices`,
            `${SITE_URL}/models`,
            `${SITE_URL}/en/models`,
            `${SITE_URL}/pricing`,
            `${SITE_URL}/en/pricing`,
          ]
      ).map((u) => (u.startsWith("http") ? u : `${SITE_URL}${u.startsWith("/") ? u : `/${u}`}`))
    )
  );

  const payload = {
    host,
    key,
    keyLocation,
    urlList,
  };

  const res = await fetch("https://api.indexnow.org/indexnow", {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify(payload),
  });

  if (!res.ok && res.status !== 202) {
    const body = await res.text().catch(() => "");
    console.warn(`⚠️  IndexNow returned HTTP ${res.status}: ${body}`);
    return { ok: false, status: res.status, body };
  }

  console.log(`🚀 IndexNow submitted ${urlList.length} URL(s) (HTTP ${res.status}).`);
  return { ok: true, status: res.status, count: urlList.length };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const cliUrls = process.argv.slice(2).filter(Boolean);
  submitIndexNow(cliUrls).catch((err) => {
    console.error(`❌ IndexNow submission failed: ${err.message}`);
    process.exit(1);
  });
}
