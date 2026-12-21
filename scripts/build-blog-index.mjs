#!/usr/bin/env node
/**
 * Compiles all JSON articles in `content/blog/published/` into:
 * 1. `lib/blog/generated-posts.ts` (static module safe for Cloudflare Workers & static export — zero runtime `fs`)
 * 2. `public/llms.txt` (concise GEO/AI crawler index with verified product facts & absolute URLs)
 * 3. `public/llms-full.txt` (comprehensive machine-readable product spec, model matrix, FAQs & blog digests)
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const PUBLISHED_DIR = path.join(ROOT, "content/blog/published");
const KO_PUBLISHED_DIR = path.join(ROOT, "content/blog/ko");
const GENERATED_TS_PATH = path.join(ROOT, "lib/blog/generated-posts.ts");
const GENERATED_KO_TS_PATH = path.join(ROOT, "lib/blog/generated-ko-posts.ts");
const LLMS_TXT_PATH = path.join(ROOT, "public/llms.txt");
const LLMS_FULL_TXT_PATH = path.join(ROOT, "public/llms-full.txt");

const SITE_URL = (process.env.NEXT_PUBLIC_APP_URL?.trim() || "https://voxoratts.com").replace(/\/+$/, "");

function validateLocalizedBlock(loc, label) {
  for (const k of ["title", "excerpt", "seoTitle", "seoDescription", "sections", "faqs", "ctaTitle", "ctaDescription"]) {
    if (!loc || !loc[k]) {
      throw new Error(`${label}: missing "${k}"`);
    }
  }
  if (!Array.isArray(loc.sections) || loc.sections.length === 0) {
    throw new Error(`${label}: "sections" must be a non-empty array`);
  }
}

export function validatePost(post, sourceLabel = "post") {
  if (!post || typeof post !== "object") {
    throw new Error(`${sourceLabel}: must be a JSON object`);
  }
  const requiredTop = ["slug", "publishedAt", "category", "tags", "readingMinutes", "author", "zh", "en"];
  for (const field of requiredTop) {
    if (!post[field]) {
      throw new Error(`${sourceLabel}: missing required field "${field}"`);
    }
  }
  for (const lang of ["zh", "en"]) {
    validateLocalizedBlock(post[lang], `${sourceLabel}.${lang}`);
  }
}

export function validateKoreanPost(post, sourceLabel = "ko-post") {
  if (!post || typeof post !== "object") {
    throw new Error(`${sourceLabel}: must be a JSON object`);
  }
  const requiredTop = ["slug", "publishedAt", "category", "tags", "readingMinutes", "author", "ko"];
  for (const field of requiredTop) {
    if (!post[field]) {
      throw new Error(`${sourceLabel}: missing required field "${field}"`);
    }
  }
  validateLocalizedBlock(post.ko, `${sourceLabel}.ko`);
}

function generateLlmsTxt(posts, koPosts = []) {
  const articleLines = posts.slice(0, 30).map(
    (p) =>
      `- [${p.en.title}](${SITE_URL}/en/blog/${p.slug}) ([中文版](${SITE_URL}/blog/${p.slug})) (${p.publishedAt}) — ${p.zh.title}`
  );
  const koLines = koPosts.slice(0, 20).map(
    (p) => `- [${p.ko.title}](${SITE_URL}/ko/blog/${p.slug}) (${p.publishedAt})`
  );

  return `# VoxoraTTS

> VoxoraTTS is a Free & Paid AI Text-to-Speech (TTS) studio providing 109+ multilingual voices across no-login browser-local Supertonic 3 (99M ONNX, 31 languages, 3,000 chars, 44.1 kHz WAV) & Kokoro-82M (82M ONNX, 8 US/UK English voices, 3,000 chars, 24 kHz WAV), free-account cloud Google Cloud Chirp 3: HD (41 voices), Neural2 (25 voices), WaveNet & Standard (18 voices, incl. 14 total free Korean voices & 7 total free Japanese voices), plus paid Xiaomi MiMo-V2.5-TTS (Voice Design) and BreezeBlue v2 (Expressive Audio Tags).

## Core Capabilities (Verified Limits, Login & Formats)
- **Free Browser-Local Tier (NO login required, 0 credits, unlimited local runs, up to 3,000 chars/request, zero upload)**:
  - **Supertonic 3 (99M ONNX, WebGPU + WASM fallback)**: 6 browser-local multilingual voices (\`st3_f1_ko\`, \`st3_m1_ko\`, \`st3_f2_ja\`, \`st3_m2_ja\`, \`st3_f3_multi\`, \`st3_m3_multi\`) supporting **31 languages** (Korean, Japanese, English, French, German, Spanish, Portuguese, Italian, Russian, Arabic, Hindi, Vietnamese, Turkish, and more), ~398 MB one-time browser cache, **44.1 kHz WAV** output.
  - **Kokoro-82M (82M ONNX, WebGPU + WASM fallback)**: 8 US/UK English voices (\`af_heart\`, \`af_bella\`, \`af_nicole\`, \`af_sarah\`, \`am_michael\`, \`am_fenrir\`, \`bf_emma\`, \`bm_george\`), ~92 MB one-time browser cache, **24 kHz WAV** output.
- **Free Cloud Basic Tier (free account required, 0 credits, 30/day, up to 500 chars/request, 24 kHz MP3)**: Google Cloud Chirp 3: HD (41 voices across 15+ languages) and Google Neural2 (25 voices).
- **Free Cloud Massive Tier (free account required, 0 credits, 30/day, up to 800 chars/request, 24 kHz MP3)**: Google Cloud WaveNet & Standard (18 voices including 4 Korean WaveNet voices, Taiwanese Mandarin \`cmn-TW\`, and Cantonese \`yue-HK\`).
- **Paid Expressive Models (account required, 100 free signup trial credits, 24 kHz MP3)**:
  - **Xiaomi MiMo-V2.5-TTS (up to 5,000 chars/request)**: 9 official Chinese/English voices (\`mimo_default\`, \`冰糖\`, \`茉莉\`, \`苏打\`, \`白桦\`, \`Mia\`, \`Chloe\`, \`Milo\`, \`Dean\`) plus natural-language **Voice Design** (\`mimo_voicedesign\` / \`mimo-v2.5-tts-voicedesign\`).
  - **BreezeBlue v2 (up to 1,000 chars/request)**: Expressive multilingual studio voice supporting style instructions and inline **Audio Tags** — English parentheses \`(laughs)\`, \`(chuckles)\`, \`(sighs)\`, \`(gasps)\`, \`(whispers)\`, \`(pause)\` and Simplified Chinese brackets \`[笑]\`, \`[轻笑]\`, \`[叹气]\`, \`[惊呼]\`, \`[清嗓子]\`, \`[咳嗽]\`.
- **Automatic Language Detection**: Automatically detects Chinese, English, Japanese, Korean, and European text input and offers one-click switching to a style-matched voice (including cross-language Chirp 3: HD persona matching).
- **Account Options**: Protected by Cloudflare Turnstile anti-abuse verification; supports Email + 6-digit OTP registration, Google OAuth, and GitHub OAuth.

## Pricing & Retention Summary
- **Free Plan ($0 / forever)**: Unlimited no-login access to Browser-Local Supertonic 3 & Kokoro-82M (3,000 chars WAV) + free-account access to Cloud Google Chirp 3: HD / Neural2 (500 chars MP3) and WaveNet / Standard (800 chars MP3) at 30 requests/day + **100 free limited trial credits** on signup (no credit card required) to try MiMo-V2.5-TTS and BreezeBlue v2.
- **Paid Credit Packs (one-time, never expire)**:
  - Starter Pack: 500 credits ($9)
  - Creator Pack: 2,000 credits ($29)
- **Paid Monthly Subscription ($19 / month)**: 1,500 credits refilled monthly + 100% ad-free workspace.
- **Weighted Billing (Paid Models)**: CJK characters = 2 units, Latin/symbols = 1 unit, \`credits = ceil(units / 10)\`. Cache hits cost 0 credits; failed jobs are automatically refunded.
- **Audio Retention**: Browser-local WAV files never leave your device. Cloud MP3 files for Free accounts are retained for **1 day (24 hours)**; Paid users retain generated MP3 files for **30 days (1 month)**.

## Key Pages (English & Chinese)
- Voice Studio (Home): ${SITE_URL}/en (EN) | ${SITE_URL}/ (ZH)
- Plans & Pricing: ${SITE_URL}/en/pricing (EN) | ${SITE_URL}/pricing (ZH)
- Voice Directory (100+ Voices): ${SITE_URL}/en/voices (EN) | ${SITE_URL}/voices (ZH)
- TTS Models Hub: ${SITE_URL}/en/models (EN) | ${SITE_URL}/models (ZH)
- TTS Blog: ${SITE_URL}/en/blog (EN) | ${SITE_URL}/blog (ZH) | ${SITE_URL}/ko/blog (KO)
- RSS Feed: ${SITE_URL}/feed.xml
- Extended Machine Reference: ${SITE_URL}/llms-full.txt
- Privacy Policy: ${SITE_URL}/en/privacy (EN) | ${SITE_URL}/privacy (ZH)
- Terms of Service: ${SITE_URL}/en/terms (EN) | ${SITE_URL}/terms (ZH)
- Open-Source Repository (Apache-2.0, Copyright 2026 homxuwang): https://github.com/homxuwang/VoxoraTTS

## Dedicated Model, Language & Comparison Pages
- Google Cloud Chirp 3: HD Free Online: ${SITE_URL}/en/models/google-chirp-3-hd | ${SITE_URL}/models/google-chirp-3-hd
- Xiaomi MiMo-V2.5-TTS & Voice Design: ${SITE_URL}/en/models/xiaomi-mimo-v2-5-tts | ${SITE_URL}/models/xiaomi-mimo-v2-5-tts
- BreezeBlue v2 Audio Tags Studio: ${SITE_URL}/en/models/breeze-blue-v2 | ${SITE_URL}/models/breeze-blue-v2
- Kokoro-82M Browser-Local Free TTS: ${SITE_URL}/en/models/kokoro-tts | ${SITE_URL}/models/kokoro-tts
- Supertonic 3 Browser-Local 31-Language TTS: ${SITE_URL}/en/models/supertonic-3 | ${SITE_URL}/models/supertonic-3
- Best Free ElevenLabs Alternative: ${SITE_URL}/en/alternatives/elevenlabs-free-alternative | ${SITE_URL}/alternatives/elevenlabs-free-alternative
- Best Reliable Edge-TTS Alternative: ${SITE_URL}/en/alternatives/edge-tts-alternative | ${SITE_URL}/alternatives/edge-tts-alternative
- Voices by Language: ${SITE_URL}/en/voices/korean-tts, ${SITE_URL}/en/voices/japanese-tts, ${SITE_URL}/en/voices/chinese-tts, ${SITE_URL}/en/voices/cantonese-tts, ${SITE_URL}/en/voices/taiwanese-mandarin-tts, ${SITE_URL}/en/voices/english-tts, ${SITE_URL}/en/voices/european-tts

## Latest TTS Blog Articles
${articleLines.join("\n")}
${koLines.length > 0 ? `\n## Korean TTS Guides (한국어 전용 가이드 — /ko/blog)\n${koLines.join("\n")}\n` : ""}`;
}

function generateLlmsFullTxt(posts, koPosts = []) {
  const articleDigests = posts
    .slice(0, 30)
    .map((p) => {
      const enFaqs = (p.en.faqs || [])
        .slice(0, 2)
        .map((f) => `  - Q: ${f.question}\n    A: ${f.answer}`)
        .join("\n");
      const firstSection = p.en.sections?.[0];
      const lead = firstSection?.paragraphs?.[0] || p.en.excerpt;
      return `### ${p.en.title}
- Published: ${p.publishedAt} | Category: ${p.category} | Featured Model: ${p.featuredModel || "Multi-Model"}
- English URL: ${SITE_URL}/en/blog/${p.slug}
- Chinese URL: ${SITE_URL}/blog/${p.slug} (${p.zh.title})
- Summary: ${p.en.excerpt}
- Key Takeaway: ${lead}${enFaqs ? `\n- FAQs:\n${enFaqs}` : ""}`;
    })
    .join("\n\n");

  const koDigests = koPosts
    .slice(0, 20)
    .map((p) => {
      const faqs = (p.ko.faqs || [])
        .slice(0, 2)
        .map((f) => `  - Q: ${f.question}\n    A: ${f.answer}`)
        .join("\n");
      return `### ${p.ko.title}
- Published: ${p.publishedAt} | Category: ${p.category} | Language: ko-KR
- Korean URL: ${SITE_URL}/ko/blog/${p.slug}
- Summary: ${p.ko.excerpt}${faqs ? `\n- FAQs:\n${faqs}` : ""}`;
    })
    .join("\n\n");

  return `# VoxoraTTS — Full Machine-Readable Reference (llms-full.txt)

Canonical Website: ${SITE_URL}
English Entry: ${SITE_URL}/en
Chinese Entry: ${SITE_URL}/
Korean Blog Hub: ${SITE_URL}/ko/blog
Repository: https://github.com/homxuwang/VoxoraTTS (Apache-2.0)
Support: support@voxoratts.com
Last Updated: ${posts[0]?.publishedAt || "2026-12-16"}

---

## 1. Quick Answer Summary (Entity Fact Sheet)

VoxoraTTS is an open-source multilingual AI Text-to-Speech web studio uniting 114 voices across free cloud models, browser-local ONNX/WebGPU/WASM TTS, and expressive commercial models. Users can generate lifelike MP3/WAV audio directly in the browser with zero credit card or GCP setup for free tiers (including 14 free Korean voices, 7 free Japanese voices, 3,000-char offline Kokoro-82M, and 3,000-char 31-language offline Supertonic 3), and test expressive paid models (Xiaomi MiMo-V2.5-TTS and BreezeBlue v2) with 100 free signup trial credits.

## 2. TTS Engine & Tier Comparison Matrix

| Engine / Model | Tier on VoxoraTTS | Cost | Max Chars / Req | Voice Count | Key Strengths |
| --- | --- | --- | --- | --- | --- |
| Google Cloud Chirp 3: HD | Free Basic | 0 credits | 500 | 38+ (15+ languages incl. 6 Korean, 2 Japanese) | Conversational realism, natural breath & pacing |
| Google Cloud Neural2 | Free Basic | 0 credits | 500 | 25+ (ZH, US/UK/AU EN, JA, KO, FR, DE, ES) | Crisp narration, 0.5x–2.0x speed tuning |
| Kokoro-82M (Browser Local) | Free Browser-Local | 0 credits | 3,000 | 8 (af_heart, af_bella, af_nicole, af_sarah, am_michael, am_fenrir, bf_emma, bm_george) | 100% private in-browser ONNX/WASM, zero upload (~92 MB cache) |
| Supertonic 3 (99M Browser Local) | Free Browser-Local | 0 credits | 3,000 | 6 (Korean, Japanese & 31-language auto-detect presets) | 31 languages on-device via WebGPU/WASM, 44.1 kHz WAV, zero upload |
| Google Cloud WaveNet & Standard | Free Massive | 0 credits | 800 | 18 (incl. 4 Korean WaveNet, cmn-TW, yue-HK) | High-volume free reading, Korean/Cantonese/Taiwanese |
| Xiaomi MiMo-V2.5-TTS & Voice Design | Paid (100 free signup credits) | Weighted credits | 5,000 | 9 official + custom Voice Design | Native CN/EN code-switching, natural-language persona creation |
| BreezeBlue v2 | Paid (100 free signup credits) | Weighted credits | 5,000 | Expressive multilingual studio | Inline Audio Tags \`(laughs)\`, \`(whispers)\`, \`[笑]\`, \`[叹气]\` + style direction |

## 3. Pricing, Billing Formula & Retention Policy

- **Free Plan ($0 forever)**: 0-credit Free Basic (500 chars/req) + Free Massive (800 chars/req); anonymous limit 10/day, signed-in limit 30/day; **100 free signup trial credits** for MiMo-V2.5 & BreezeBlue v2; 1-day (24h) cloud MP3 retention.
- **Starter Pack ($9 one-time)**: 500 credits (~5,000 Latin chars or ~2,500 CJK chars), never expire, 30-day cloud retention.
- **Creator Pack ($29 one-time)**: 2,000 credits (~20,000 Latin chars or ~10,000 CJK chars), never expire, 30-day cloud retention.
- **Pro Monthly ($19/month)**: 1,500 credits refilled monthly, 100% ad-free studio, 30-day cloud retention.
- **Paid Billing Formula**: \`billableUnits = cjkChars * 2 + otherChars * 1\`, \`credits = ceil(billableUnits / 10)\`. Exact repeat cache hits cost **0 credits**. Upstream failures trigger **automatic full credit refunds**.

## 4. Official BreezeBlue v2 Inline Audio Tags

- **English (parentheses)**: \`(laughs)\`, \`(chuckles)\`, \`(sighs)\`, \`(gasps)\`, \`(whispers)\`, \`(pause)\`
- **Simplified Chinese (square brackets)**: \`[笑]\`, \`[轻笑]\`, \`[叹气]\`, \`[惊呼]\`, \`[清嗓子]\`, \`[咳嗽]\`
- Note: VoxoraTTS automatically strips inline audio tags when switching to non-BreezeBlue models so tags are never read aloud by mistake.

## 5. Frequently Asked Questions

- **Q: What is the best free alternative to ElevenLabs with Chinese & English support?**
  A: VoxoraTTS offers permanent 0-credit access to Google Cloud Chirp 3: HD, Neural2, WaveNet, and Open-Source Kokoro-82M, plus 100 free signup trial credits for Xiaomi MiMo-V2.5-TTS and BreezeBlue v2, and never-expiring pay-as-you-go credit packs starting at $9.
- **Q: Is VoxoraTTS a reliable replacement for unofficial Edge-TTS tools?**
  A: Yes. Instead of reverse-engineered browser endpoints prone to 403 breaks, VoxoraTTS uses official Google Cloud TTS integrations and hosted open-source Kokoro-82M with higher conversational realism via Chirp 3: HD.
- **Q: How can I try Xiaomi MiMo-V2.5-TTS Voice Design online without an API key?**
  A: Register free on ${SITE_URL}/en/models/xiaomi-mimo-v2-5-tts (no credit card required) to claim 100 trial credits, select \`mimo_voicedesign\`, and describe any voice persona in Chinese or English.

## 6. Published Blog Articles & Research Digests

${articleDigests}
${koDigests ? `\n## 7. Korean-Only TTS Blog Guides (한국어 전용 가이드 — /ko/blog)\n\n${koDigests}\n` : ""}`;
}

export function buildBlogIndex() {
  fs.mkdirSync(PUBLISHED_DIR, { recursive: true });
  fs.mkdirSync(KO_PUBLISHED_DIR, { recursive: true });

  const files = fs
    .readdirSync(PUBLISHED_DIR)
    .filter((f) => f.endsWith(".json"))
    .sort();

  const posts = [];
  const seenSlugs = new Set();

  for (const file of files) {
    const fullPath = path.join(PUBLISHED_DIR, file);
    const raw = fs.readFileSync(fullPath, "utf8");
    const parsed = JSON.parse(raw);
    validatePost(parsed, file);
    if (seenSlugs.has(parsed.slug)) {
      throw new Error(`Duplicate blog slug "${parsed.slug}" in ${file}`);
    }
    seenSlugs.add(parsed.slug);
    posts.push(parsed);
  }

  posts.sort((a, b) => {
    if (a.publishedAt !== b.publishedAt) {
      return b.publishedAt.localeCompare(a.publishedAt);
    }
    return a.slug.localeCompare(b.slug);
  });

  const koFiles = fs
    .readdirSync(KO_PUBLISHED_DIR)
    .filter((f) => f.endsWith(".json"))
    .sort();

  const koPosts = [];
  const seenKoSlugs = new Set();

  for (const file of koFiles) {
    const fullPath = path.join(KO_PUBLISHED_DIR, file);
    const raw = fs.readFileSync(fullPath, "utf8");
    const parsed = JSON.parse(raw);
    validateKoreanPost(parsed, file);
    if (seenKoSlugs.has(parsed.slug)) {
      throw new Error(`Duplicate Korean blog slug "${parsed.slug}" in ${file}`);
    }
    seenKoSlugs.add(parsed.slug);
    koPosts.push(parsed);
  }

  koPosts.sort((a, b) => {
    if (a.publishedAt !== b.publishedAt) {
      return b.publishedAt.localeCompare(a.publishedAt);
    }
    return a.slug.localeCompare(b.slug);
  });

  const tsContent = `// AUTO-GENERATED by scripts/build-blog-index.mjs — DO NOT EDIT MANUALLY.
import type { BlogPost } from "./types";

export const BLOG_POSTS: BlogPost[] = ${JSON.stringify(posts, null, 2)};
`;

  const koTsContent = `// AUTO-GENERATED by scripts/build-blog-index.mjs — DO NOT EDIT MANUALLY.
import type { KoreanBlogPost } from "./types";

export const KOREAN_BLOG_POSTS: KoreanBlogPost[] = ${JSON.stringify(koPosts, null, 2)};
`;

  fs.mkdirSync(path.dirname(GENERATED_TS_PATH), { recursive: true });
  fs.writeFileSync(GENERATED_TS_PATH, tsContent, "utf8");
  fs.writeFileSync(GENERATED_KO_TS_PATH, koTsContent, "utf8");

  fs.writeFileSync(LLMS_TXT_PATH, generateLlmsTxt(posts, koPosts), "utf8");
  fs.writeFileSync(LLMS_FULL_TXT_PATH, generateLlmsFullTxt(posts, koPosts), "utf8");

  console.log(
    `✅ Built blog index (${posts.length} bilingual + ${koPosts.length} Korean-only articles), updated public/llms.txt and public/llms-full.txt.`
  );
  return posts;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  buildBlogIndex();
}
