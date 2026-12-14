#!/usr/bin/env node
/**
 * Daily automated TTS blog publisher for VoxoraTTS.
 *
 * Strategy:
 * 1. Idempotency: if a post with today's date (Asia/Shanghai) already exists in
 *    `content/blog/published/`, exits cleanly unless `--force` is passed.
 * 2. Priority A (Curated Queue, $0): pops the next pre-written bilingual JSON
 *    article from `content/blog/queue/`, stamps today's date, and publishes it.
 * 3. Priority B (AI Auto-Writer): when `queue/` is empty and `GEMINI_API_KEY`
 *    (Google AI Studio free tier) or `OPENAI_API_KEY` is configured in GitHub
 *    Secrets, selects the next unused TTS topic from `content/blog/topics.json`
 *    (or invents a fresh TTS topic) and generates a validated bilingual article.
 * 4. Rebuilds `lib/blog/generated-posts.ts` and `public/llms.txt`.
 */
import fs from "node:fs";
import path from "node:path";
import { buildBlogIndex, validatePost } from "./build-blog-index.mjs";
import { submitBaidu } from "./notify-baidu.mjs";
import { submitIndexNow } from "./notify-indexnow.mjs";

const ROOT = process.cwd();
const PUBLISHED_DIR = path.join(ROOT, "content/blog/published");
const QUEUE_DIR = path.join(ROOT, "content/blog/queue");
const TOPICS_PATH = path.join(ROOT, "content/blog/topics.json");

const force = process.argv.includes("--force") || process.env.FORCE_PUBLISH === "true";

function getTodayBeijingDate() {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return formatter.format(new Date()); // YYYY-MM-DD
}

function getPublishedPosts() {
  fs.mkdirSync(PUBLISHED_DIR, { recursive: true });
  return fs
    .readdirSync(PUBLISHED_DIR)
    .filter((f) => f.endsWith(".json"))
    .map((f) => JSON.parse(fs.readFileSync(path.join(PUBLISHED_DIR, f), "utf8")));
}

function publishFromQueue(today, existingSlugs) {
  if (!fs.existsSync(QUEUE_DIR)) return null;
  const queuedFiles = fs
    .readdirSync(QUEUE_DIR)
    .filter((f) => f.endsWith(".json"))
    .sort();

  for (const file of queuedFiles) {
    const srcPath = path.join(QUEUE_DIR, file);
    const post = JSON.parse(fs.readFileSync(srcPath, "utf8"));
    if (existingSlugs.has(post.slug)) {
      fs.unlinkSync(srcPath);
      continue;
    }
    post.publishedAt = today;
    validatePost(post, file);
    const destName = `${today}-${post.slug}.json`;
    const destPath = path.join(PUBLISHED_DIR, destName);
    fs.writeFileSync(destPath, `${JSON.stringify(post, null, 2)}\n`, "utf8");
    fs.unlinkSync(srcPath);
    console.log(`📰 Published curated queued article: ${destName}`);
    return post;
  }

  return null;
}

function buildAiPrompt(topicObj, today) {
  return `You are the senior technical editor of VoxoraTTS (https://voxoratts.com), a bilingual (Chinese & English) AI Text-to-Speech workspace supporting Google Cloud TTS (Chirp 3: HD, Neural2, WaveNet, Standard), Open-Source Kokoro TTS, Xiaomi MiMo-V2.5-TTS (Voice Design), and BreezeBlue v2 (Expressive Audio Tags).

Write ONE deeply informative, original, practical, SEO/GEO-optimized bilingual (Simplified Chinese \`zh\` + English \`en\`) blog article on the following TTS topic:
- Target slug: ${topicObj.slug}
- Category: ${topicObj.category} (must be one of "models" | "comparisons" | "guides" | "engineering")
- Topic brief: ${topicObj.topic}
- Tags: ${JSON.stringify(topicObj.tags)}
- Publication date: ${today}

Strict rules:
1. Return ONLY valid JSON matching the exact schema below (no markdown fences, no commentary).
2. Avoid marketing fluff; include real technical details, concrete numbers/tables, and balanced trade-offs.
3. Never use the phrase "双引擎" or "Dual-Engine", and never expose internal hosting infrastructure details (such as Cloudflare Workers/D1/R2/KV).
4. Each language (\`zh\` and \`en\`) must have 2–3 substantive sections, at least one comparison/reference table in one section, helpful bullet points, 1 callout box, and 2 concise FAQs.
5. Keep natural reading time 5–7 minutes.

Exact JSON schema:
{
  "slug": "${topicObj.slug}",
  "publishedAt": "${today}",
  "category": "${topicObj.category}",
  "tags": ["..."],
  "readingMinutes": 6,
  "author": "VoxoraTTS Editorial",
  "featuredModel": "Primary model name",
  "zh": {
    "title": "string",
    "excerpt": "string (1-2 sentences)",
    "seoTitle": "string",
    "seoDescription": "string (under 155 chars)",
    "keywords": ["..."],
    "sections": [
      {
        "id": "kebab-case-id",
        "heading": "string",
        "paragraphs": ["..."],
        "bullets": ["optional"],
        "table": { "headers": ["..."], "rows": [["..."]] },
        "callout": { "title": "...", "body": "..." }
      }
    ],
    "faqs": [{ "question": "...", "answer": "..." }],
    "ctaTitle": "string",
    "ctaDescription": "string"
  },
  "en": {
    "title": "string",
    "excerpt": "string",
    "seoTitle": "string",
    "seoDescription": "string",
    "keywords": ["..."],
    "sections": [ ...same shape... ],
    "faqs": [{ "question": "...", "answer": "..." }],
    "ctaTitle": "string",
    "ctaDescription": "string"
  }
}`;
}

async function generateWithGemini(prompt, apiKey) {
  const model = process.env.GEMINI_BLOG_MODEL?.trim() || "gemini-2.5-flash";
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.7,
          responseMimeType: "application/json",
        },
      }),
    }
  );
  if (!res.ok) {
    throw new Error(`Gemini API failed (${res.status}): ${await res.text()}`);
  }
  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error("Gemini API returned empty content.");
  return JSON.parse(text);
}

async function generateWithOpenAI(prompt, apiKey) {
  const baseUrl = (process.env.OPENAI_BASE_URL?.trim() || "https://api.openai.com/v1").replace(/\/+$/, "");
  const model = process.env.OPENAI_BLOG_MODEL?.trim() || "gpt-4o-mini";
  const res = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      temperature: 0.7,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: "Return strictly valid JSON only." },
        { role: "user", content: prompt },
      ],
    }),
  });
  if (!res.ok) {
    throw new Error(`OpenAI API failed (${res.status}): ${await res.text()}`);
  }
  const data = await res.json();
  const text = data?.choices?.[0]?.message?.content;
  if (!text) throw new Error("OpenAI API returned empty content.");
  return JSON.parse(text);
}

async function publishWithAi(today, existingSlugs) {
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  const openaiKey = process.env.OPENAI_API_KEY?.trim();
  if (!geminiKey && !openaiKey) {
    console.log(
      "ℹ️  Curated queue is empty and neither GEMINI_API_KEY nor OPENAI_API_KEY is configured. Skipping new article generation."
    );
    return null;
  }

  let topics = [];
  if (fs.existsSync(TOPICS_PATH)) {
    topics = JSON.parse(fs.readFileSync(TOPICS_PATH, "utf8"));
  }

  let nextTopic = topics.find((t) => !existingSlugs.has(t.slug));
  if (!nextTopic) {
    nextTopic = {
      slug: `tts-trends-and-model-digest-${today}`,
      category: "models",
      topic: `Practical guide to modern AI Text-to-Speech models, voice quality benchmarks, and cost optimization tips (${today} edition)`,
      tags: ["AI TTS", "Voice Models", "Speech Synthesis", "Guide"],
    };
  }

  console.log(`🤖 Generating daily TTS blog article via ${geminiKey ? "Gemini" : "OpenAI"}: ${nextTopic.slug}`);
  const prompt = buildAiPrompt(nextTopic, today);
  const generated = geminiKey
    ? await generateWithGemini(prompt, geminiKey)
    : await generateWithOpenAI(prompt, openaiKey);

  generated.slug = nextTopic.slug;
  generated.publishedAt = today;
  if (!["models", "comparisons", "guides", "engineering"].includes(generated.category)) {
    generated.category = nextTopic.category || "models";
  }

  validatePost(generated, `AI(${nextTopic.slug})`);
  const destName = `${today}-${generated.slug}.json`;
  fs.writeFileSync(
    path.join(PUBLISHED_DIR, destName),
    `${JSON.stringify(generated, null, 2)}\n`,
    "utf8"
  );
  console.log(`✅ Generated & saved daily article: ${destName}`);
  return generated;
}

function setGithubOutput(key, value) {
  const outFile = process.env.GITHUB_OUTPUT;
  if (!outFile) return;
  fs.appendFileSync(outFile, `${key}=${value}\n`, "utf8");
}

async function main() {
  const today = getTodayBeijingDate();
  const existing = getPublishedPosts();
  const existingSlugs = new Set(existing.map((p) => p.slug));

  if (!force && existing.some((p) => p.publishedAt === today)) {
    console.log(`ℹ️  An article is already published for ${today}. Rebuilding index only.`);
    buildBlogIndex();
    setGithubOutput("published", "false");
    return;
  }

  let post = publishFromQueue(today, existingSlugs);
  if (!post) {
    post = await publishWithAi(today, existingSlugs);
  }

  buildBlogIndex();

  if (post) {
    setGithubOutput("published", "true");
    setGithubOutput("slug", post.slug);
    setGithubOutput("title", post.zh.title);
    await submitIndexNow([
      `/blog/${post.slug}`,
      `/en/blog/${post.slug}`,
      "/blog",
      "/en/blog",
      "/feed.xml",
    ]).catch((err) => {
      console.warn(`⚠️  IndexNow notification skipped: ${err.message}`);
    });
    await submitBaidu([`/blog/${post.slug}`, "/blog"]).catch((err) => {
      console.warn(`⚠️  Baidu push skipped: ${err.message}`);
    });
  } else {
    setGithubOutput("published", "false");
  }
}

main().catch((err) => {
  console.error(`❌ Daily blog publisher failed: ${err.message}`);
  process.exit(1);
});
