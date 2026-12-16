import type { Metadata } from "next";
import type { Locale } from "@/lib/i18n";
import { buildLocaleAlternates, getSiteUrl, SITE_NAME } from "@/lib/seo";
import {
  getLocalizedText,
  type AlternativePageConfig,
  type ModelPageConfig,
  type VoiceLanguagePageConfig,
} from "@/lib/seo-pages";

export function buildVoicesHubMetadata(locale: Locale): Metadata {
  const isEn = locale === "en";
  const siteUrl = getSiteUrl();
  const url = isEn ? `${siteUrl}/en/voices` : `${siteUrl}/voices`;

  return {
    title: isEn
      ? "100+ Multilingual AI Voices Directory — Free & Expressive TTS"
      : "100+ 多语种 AI 配音音色库 — 免费高清与情感音色试听",
    description: isEn
      ? "Explore and preview 100+ multilingual AI voices on VoxoraTTS: Mandarin, Cantonese, Taiwanese Mandarin, US/UK/AU English, Korean (12 voices), Japanese, French, German, Spanish, and more."
      : "在线试听 VoxoraTTS 全部 100+ 多语种 AI 音色：涵盖中文普通话、粤语、台湾国语、美英澳英语、韩语（12 音色）、日语及全球 15+ 语种，一键直达工作台合成 MP3。",
    alternates: buildLocaleAlternates("/voices", locale),
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      locale: isEn ? "en_US" : "zh_CN",
      alternateLocale: isEn ? ["zh_CN"] : ["en_US"],
      url,
      title: isEn
        ? "VoxoraTTS Voice Directory — 100+ Multilingual AI Voices"
        : "VoxoraTTS 100+ 多语种 AI 配音音色库",
      description: isEn
        ? "Preview free Google Chirp 3: HD, Neural2, WaveNet, Browser-Local Kokoro-82M, plus expressive Xiaomi MiMo-V2.5 & BreezeBlue v2 voices."
        : "试听 Google Chirp 3: HD、Neural2、WaveNet、浏览器本地 Kokoro-82M 免费音色以及小米 MiMo-V2.5、BreezeBlue v2 情感角色音色。",
      images: [{ url: "/og-cover.png", width: 1200, height: 630, type: "image/png" }],
    },
    twitter: {
      card: "summary_large_image",
      title: isEn ? "VoxoraTTS 100+ AI Voice Directory" : "VoxoraTTS 100+ AI 音色库",
      description: isEn
        ? "Preview 100+ multilingual AI voices and synthesize MP3s free online."
        : "在线试听 100+ 多语种 AI 音色，0 积分免费生成 MP3。",
      images: ["/og-cover.png"],
    },
  };
}

export function buildVoiceLanguageMetadata(
  page: VoiceLanguagePageConfig,
  locale: Locale
): Metadata {
  const isEn = locale === "en";
  const siteUrl = getSiteUrl();
  const url = isEn
    ? `${siteUrl}/en/voices/${page.slug}`
    : `${siteUrl}/voices/${page.slug}`;

  return {
    title: getLocalizedText(page.seoTitle, locale),
    description: getLocalizedText(page.seoDescription, locale),
    alternates: buildLocaleAlternates(`/voices/${page.slug}`, locale),
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      locale: isEn ? "en_US" : "zh_CN",
      alternateLocale: isEn ? ["zh_CN"] : ["en_US"],
      url,
      title: getLocalizedText(page.seoTitle, locale),
      description: getLocalizedText(page.seoDescription, locale),
      images: [{ url: "/og-cover.png", width: 1200, height: 630, type: "image/png" }],
    },
    twitter: {
      card: "summary_large_image",
      title: getLocalizedText(page.seoTitle, locale),
      description: getLocalizedText(page.seoDescription, locale),
      images: ["/og-cover.png"],
    },
  };
}

export function buildModelsHubMetadata(locale: Locale): Metadata {
  const isEn = locale === "en";
  const siteUrl = getSiteUrl();
  const url = isEn ? `${siteUrl}/en/models` : `${siteUrl}/models`;

  return {
    title: isEn
      ? "AI TTS Models Hub — Chirp 3: HD, MiMo-V2.5, BreezeBlue v2 & Kokoro-82M"
      : "AI 语音合成模型中心 — Chirp 3: HD / 小米 MiMo-V2.5 / BreezeBlue v2 / Kokoro",
    description: isEn
      ? "Compare and launch top AI Text-to-Speech models online on VoxoraTTS: free Google Cloud Chirp 3: HD & Kokoro-82M, plus expressive Xiaomi MiMo-V2.5-TTS and BreezeBlue v2."
      : "一站对比并在线试用主流 AI 语音合成（TTS）模型：免费 Google Cloud Chirp 3: HD、开源 Kokoro-82M，以及收费小米 MiMo-V2.5-TTS 文字捏声与 BreezeBlue v2 情感音频标签。",
    alternates: buildLocaleAlternates("/models", locale),
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      locale: isEn ? "en_US" : "zh_CN",
      alternateLocale: isEn ? ["zh_CN"] : ["en_US"],
      url,
      title: isEn ? "VoxoraTTS AI Speech Models Hub" : "VoxoraTTS AI 语音合成模型中心",
      description: isEn
        ? "Run Google Chirp 3: HD, Kokoro-82M, Xiaomi MiMo-V2.5-TTS, and BreezeBlue v2 in one studio."
        : "一个工作台集合 Chirp 3: HD、Kokoro-82M、小米 MiMo-V2.5-TTS 与 BreezeBlue v2。",
      images: [{ url: "/og-cover.png", width: 1200, height: 630, type: "image/png" }],
    },
    twitter: {
      card: "summary_large_image",
      title: isEn ? "VoxoraTTS AI TTS Models" : "VoxoraTTS AI 语音模型中心",
      description: isEn
        ? "Compare Google Chirp 3: HD, Kokoro-82M, MiMo-V2.5-TTS, and BreezeBlue v2."
        : "对比与试用 Google Chirp 3: HD、Kokoro-82M、MiMo-V2.5-TTS 与 BreezeBlue v2。",
      images: ["/og-cover.png"],
    },
  };
}

export function buildModelPageMetadata(
  model: ModelPageConfig,
  locale: Locale
): Metadata {
  const isEn = locale === "en";
  const siteUrl = getSiteUrl();
  const url = isEn
    ? `${siteUrl}/en/models/${model.slug}`
    : `${siteUrl}/models/${model.slug}`;

  return {
    title: getLocalizedText(model.seoTitle, locale),
    description: getLocalizedText(model.seoDescription, locale),
    alternates: buildLocaleAlternates(`/models/${model.slug}`, locale),
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      locale: isEn ? "en_US" : "zh_CN",
      alternateLocale: isEn ? ["zh_CN"] : ["en_US"],
      url,
      title: getLocalizedText(model.seoTitle, locale),
      description: getLocalizedText(model.seoDescription, locale),
      images: [{ url: "/og-cover.png", width: 1200, height: 630, type: "image/png" }],
    },
    twitter: {
      card: "summary_large_image",
      title: getLocalizedText(model.seoTitle, locale),
      description: getLocalizedText(model.seoDescription, locale),
      images: ["/og-cover.png"],
    },
  };
}

export function buildAlternativePageMetadata(
  alt: AlternativePageConfig,
  locale: Locale
): Metadata {
  const isEn = locale === "en";
  const siteUrl = getSiteUrl();
  const url = isEn
    ? `${siteUrl}/en/alternatives/${alt.slug}`
    : `${siteUrl}/alternatives/${alt.slug}`;

  return {
    title: getLocalizedText(alt.seoTitle, locale),
    description: getLocalizedText(alt.seoDescription, locale),
    alternates: buildLocaleAlternates(`/alternatives/${alt.slug}`, locale),
    openGraph: {
      type: "article",
      siteName: SITE_NAME,
      locale: isEn ? "en_US" : "zh_CN",
      alternateLocale: isEn ? ["zh_CN"] : ["en_US"],
      url,
      title: getLocalizedText(alt.seoTitle, locale),
      description: getLocalizedText(alt.seoDescription, locale),
      images: [{ url: "/og-cover.png", width: 1200, height: 630, type: "image/png" }],
    },
    twitter: {
      card: "summary_large_image",
      title: getLocalizedText(alt.seoTitle, locale),
      description: getLocalizedText(alt.seoDescription, locale),
      images: ["/og-cover.png"],
    },
  };
}
