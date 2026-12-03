#!/usr/bin/env node
/**
 * Pre-warms permanent Cloudflare R2 voice preview caches (`tts/previews/v1/`)
 * by iterating through every voice returned by `/api/voices` and requesting
 * `/api/voices/preview?voiceId=...` once.
 *
 * - Already-cached voices (`X-Preview-Cache: HIT`) complete immediately and do
 *   not count toward rate limits or upstream API quotas.
 * - Uncached voices (`MISS` / `MISS-UPSTREAM`) are paced politely and automatically
 *   retried if HTTP 429 is encountered.
 *
 * Usage:
 *   node scripts/prewarm-previews.mjs
 *   APP_URL=https://voxoratts.com node scripts/prewarm-previews.mjs --provider=mimo
 */

const appUrl = (
  process.env.APP_URL ||
  process.env.NEXT_PUBLIC_APP_URL ||
  "https://voxoratts.com"
).replace(/\/+$/, "");

const providerArg = process.argv
  .find((arg) => arg.startsWith("--provider="))
  ?.split("=")[1]
  ?.trim()
  .toLowerCase();

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function main() {
  console.log(`Fetching voice catalog from ${appUrl}/api/voices ...`);
  const listRes = await fetch(`${appUrl}/api/voices?t=${Date.now()}`);
  if (!listRes.ok) {
    throw new Error(`Failed to fetch /api/voices (HTTP ${listRes.status})`);
  }
  const listJson = await listRes.json();
  let voices = Array.isArray(listJson.voices) ? listJson.voices : [];

  if (providerArg) {
    voices = voices.filter((v) => v.provider === providerArg);
    console.log(`Filtering by provider="${providerArg}": ${voices.length} voices`);
  } else {
    console.log(`Found ${voices.length} total voices.`);
  }

  let hitCount = 0;
  let missCount = 0;
  let failCount = 0;

  for (let i = 0; i < voices.length; i++) {
    const v = voices[i];
    const url = `${appUrl}/api/voices/preview?voiceId=${encodeURIComponent(v.id)}`;
    const prefix = `[${i + 1}/${voices.length}] ${v.provider}/${v.id}`;

    let attempts = 0;
    while (attempts < 3) {
      attempts++;
      try {
        const res = await fetch(url);
        const cacheState = res.headers.get("x-preview-cache") || "UNKNOWN";
        const buf = await res.arrayBuffer();

        if (res.status === 429) {
          console.log(`${prefix} -> 429 rate-limited, waiting 15s...`);
          await sleep(15_000);
          continue;
        }

        if (res.ok && buf.byteLength > 0) {
          if (cacheState === "HIT") {
            hitCount++;
          } else {
            missCount++;
            // Polite pacing on newly synthesized/fetched previews to stay well below 25/min
            await sleep(2_600);
          }
          console.log(
            `${prefix} -> OK (${cacheState}, ${(buf.byteLength / 1024).toFixed(1)} KB)`
          );
          break;
        }

        const errText = new TextDecoder().decode(buf).slice(0, 200);
        console.warn(`${prefix} -> FAILED (HTTP ${res.status}): ${errText}`);
        failCount++;
        break;
      } catch (err) {
        if (attempts >= 3) {
          console.warn(`${prefix} -> ERROR: ${err.message}`);
          failCount++;
        } else {
          await sleep(2_000);
        }
      }
    }
  }

  console.log("");
  console.log(
    `Done! R2 Cache HIT: ${hitCount} | Newly cached in R2: ${missCount} | Failed: ${failCount}`
  );
}

main().catch((err) => {
  console.error("Prewarm failed:", err);
  process.exit(1);
});
