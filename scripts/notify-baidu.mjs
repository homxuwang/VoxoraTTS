#!/usr/bin/env node
/**
 * Pushes Chinese canonical URLs to Baidu Search Resource Platform (普通收录 API).
 *
 * Usage:
 *   BAIDU_PUSH_TOKEN=<your-token> npm run seo:baidu
 *   BAIDU_PUSH_TOKEN=<your-token> node scripts/notify-baidu.mjs /blog/slug
 *
 * Note: Only pushes Chinese routes (skips `/en/*`) to preserve Baidu daily push quota.
 */
import fs from "node:fs";
import path from "node:path";

const SITE_URL = (process.env.NEXT_PUBLIC_APP_URL?.trim() || "https://voxoratts.com").replace(/\/+$/, "");

const STATIC_ZH_PATHS = [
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
];

function collectChineseUrls() {
  const publishedDir = path.resolve(process.cwd(), "content/blog/published");
  const blogSlugs = fs.existsSync(publishedDir)
    ? fs
        .readdirSync(publishedDir)
        .filter((f) => f.endsWith(".json"))
        .map((f) => {
          try {
            return JSON.parse(fs.readFileSync(path.join(publishedDir, f), "utf8")).slug;
          } catch {
            return null;
          }
        })
        .filter(Boolean)
    : [];

  return [
    ...STATIC_ZH_PATHS.map((p) => (p === "/" ? `${SITE_URL}/` : `${SITE_URL}${p}`)),
    ...blogSlugs.map((slug) => `${SITE_URL}/blog/${slug}`),
  ];
}

export async function submitBaidu(urls = []) {
  const token = process.env.BAIDU_PUSH_TOKEN?.trim();
  if (!token) {
    console.log("ℹ️  BAIDU_PUSH_TOKEN not set; skipping Baidu URL push.");
    return { skipped: true };
  }

  const rawList = urls.length > 0 ? urls : collectChineseUrls();
  const urlList = Array.from(
    new Set(
      rawList
        .map((u) =>
          u.startsWith("http")
            ? u
            : `${SITE_URL}${u.startsWith("/") ? u : `/${u}`}`
        )
        .filter((u) => !u.includes("/en/") && !u.endsWith("/en"))
    )
  );

  if (urlList.length === 0) {
    return { skipped: true };
  }

  const endpoint = `http://data.zz.baidu.com/urls?site=${encodeURIComponent(SITE_URL)}&token=${encodeURIComponent(token)}`;
  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "text/plain" },
    body: urlList.join("\n"),
  });

  const text = await res.text().catch(() => "");
  if (!res.ok) {
    console.warn(`⚠️  Baidu push returned HTTP ${res.status}: ${text}`);
    return { ok: false, status: res.status, body: text };
  }

  console.log(`🐾 Baidu pushed ${urlList.length} Chinese URL(s): ${text}`);
  return { ok: true, status: res.status, body: text };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const cliUrls = process.argv.slice(2).filter(Boolean);
  submitBaidu(cliUrls).catch((err) => {
    console.error(`❌ Baidu push failed: ${err.message}`);
    process.exit(1);
  });
}
