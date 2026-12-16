#!/usr/bin/env node
/**
 * Notifies IndexNow (Bing, Yandex, Seznam, Naver — and indirectly ChatGPT Search)
 * about newly published or updated VoxoraTTS pages.
 *
 * Usage:
 *   npm run seo:indexnow                      # submits ALL bilingual site URLs
 *   node scripts/notify-indexnow.mjs /blog/x  # submits specific URLs
 *
 * The default public verification key matches `public/2dc0a60e3575442ef17046566cfc9c7b.txt`.
 * Override via `INDEXNOW_KEY` (and optional `INDEXNOW_KEY_LOCATION`) if rotated.
 */
import fs from "node:fs";
import path from "node:path";

const SITE_URL = (process.env.NEXT_PUBLIC_APP_URL?.trim() || "https://voxoratts.com").replace(/\/+$/, "");
const DEFAULT_INDEXNOW_KEY = "2dc0a60e3575442ef17046566cfc9c7b";

const STATIC_BASE_PATHS = [
  "/",
  "/voices",
  "/models",
  "/blog",
  "/pricing",
  "/models/google-chirp-3-hd",
  "/models/xiaomi-mimo-v2-5-tts",
  "/models/breeze-blue-v2",
  "/models/kokoro-tts",
  "/models/supertonic-3",
  "/voices/chinese-tts",
  "/voices/cantonese-tts",
  "/voices/taiwanese-mandarin-tts",
  "/voices/english-tts",
  "/voices/japanese-tts",
  "/voices/korean-tts",
  "/voices/european-tts",
  "/alternatives/elevenlabs-free-alternative",
  "/alternatives/edge-tts-alternative",
  "/privacy",
  "/terms",
];

function collectSlugsFromDir(dirPath) {
  return fs.existsSync(dirPath)
    ? fs
        .readdirSync(dirPath)
        .filter((f) => f.endsWith(".json"))
        .map((f) => {
          try {
            return JSON.parse(fs.readFileSync(path.join(dirPath, f), "utf8")).slug;
          } catch {
            return null;
          }
        })
        .filter(Boolean)
    : [];
}

function collectAllSiteUrls() {
  const publishedDir = path.resolve(process.cwd(), "content/blog/published");
  const koPublishedDir = path.resolve(process.cwd(), "content/blog/ko");
  const blogSlugs = collectSlugsFromDir(publishedDir);
  const koBlogSlugs = collectSlugsFromDir(koPublishedDir);

  const allBasePaths = [
    ...STATIC_BASE_PATHS,
    ...blogSlugs.map((slug) => `/blog/${slug}`),
  ];

  const urls = [];
  for (const base of allBasePaths) {
    urls.push(base === "/" ? `${SITE_URL}/` : `${SITE_URL}${base}`);
    urls.push(base === "/" ? `${SITE_URL}/en` : `${SITE_URL}/en${base}`);
  }
  if (koBlogSlugs.length > 0) {
    urls.push(`${SITE_URL}/ko/blog`);
    for (const slug of koBlogSlugs) {
      urls.push(`${SITE_URL}/ko/blog/${slug}`);
    }
  }
  return urls;
}

export async function submitIndexNow(urls = []) {
  const key = process.env.INDEXNOW_KEY?.trim() || DEFAULT_INDEXNOW_KEY;
  if (!key) {
    console.log("ℹ️  INDEXNOW_KEY not set; skipping IndexNow notification.");
    return { skipped: true };
  }

  const host = new URL(SITE_URL).host;
  const keyLocation =
    process.env.INDEXNOW_KEY_LOCATION?.trim() || `${SITE_URL}/${key}.txt`;

  const rawList = urls.length > 0 ? urls : collectAllSiteUrls();
  const urlList = Array.from(
    new Set(
      rawList.map((u) =>
        u.startsWith("http")
          ? u
          : `${SITE_URL}${u.startsWith("/") ? u : `/${u}`}`
      )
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
