/**
 * Resolves the canonical public origin for SEO metadata, sitemap.xml, robots.txt, and JSON-LD.
 */
export function getSiteUrl(): string {
  if (process.env.GITHUB_PAGES === "true") {
    return "https://homxuwang.github.io/VoxoraTTS";
  }
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (configured && /^https?:\/\//i.test(configured)) {
    return configured.replace(/\/+$/, "");
  }
  return "https://voxoratts.dev";
}

export const SITE_NAME = "VoxoraTTS";

export const SITE_KEYWORDS = [
  "AI Text to Speech",
  "免费 AI 配音",
  "在线文字转语音",
  "Google Cloud Chirp 3 HD TTS",
  "Xiaomi MiMo-V2.5-TTS",
  "BreezeBlue v2 TTS",
  "Kokoro Open Source TTS",
  "Voice Design 文字捏声",
  "Audio Tags 情感语音合成",
  "MP3 语音生成",
  "中文语音合成",
  "English Text to Speech",
  "Cloudflare Workers TTS",
];
