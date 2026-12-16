import type { Metadata } from "next";
import type { Locale } from "@/lib/i18n";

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
  return "https://voxoratts.com";
}

export const SITE_NAME = "VoxoraTTS";

/**
 * Single source of truth for factual product metrics across metadata, JSON-LD, UI, and llms.txt.
 */
export const SITE_FACTS = {
  voiceCount: 114,
  voiceCountLabel: "100+",
  freeBasicMaxChars: 500,
  freeMassiveMaxChars: 800,
  browserLocalMaxChars: 3000,
  paidMaxChars: 5000,
  freeSignupCredits: 100,
  freeRetentionDays: 1,
  paidRetentionDays: 30,
  audioTagsEn: "(laughs), (chuckles), (sighs), (gasps), (whispers), (pause)",
  audioTagsZh: "[笑], [轻笑], [叹气], [惊呼], [清嗓子], [咳嗽]",
  supportEmail: "support@voxoratts.com",
  githubUrl: "https://github.com/homxuwang/VoxoraTTS",
  authorName: "homxuwang",
  authorUrl: "https://github.com/homxuwang",
} as const;

export const SITE_KEYWORDS = [
  "AI Text to Speech",
  "免费 AI 配音",
  "在线文字转语音",
  "Google Cloud Chirp 3 HD TTS",
  "Xiaomi MiMo-V2.5-TTS",
  "BreezeBlue v2 TTS",
  "Kokoro-82M 浏览器本地 TTS",
  "Supertonic 3 浏览器本地多语种 TTS",
  "免费韩语 AI 配音",
  "免费日语 AI 配音",
  "Voice Design 文字捏声",
  "Audio Tags 情感语音合成",
  "MP3 语音生成",
  "中文语音合成",
  "English Text to Speech",
  "AI 语音合成工作室",
];

export const SITE_KEYWORDS_EN = [
  "Free AI Text to Speech",
  "Online AI Voice Generator",
  "Free Korean AI Voice Generator",
  "Korean Text to Speech",
  "Realistic Japanese TTS",
  "Google Cloud Chirp 3 HD TTS",
  "Xiaomi MiMo-V2.5-TTS Online",
  "BreezeBlue v2 Audio Tags TTS",
  "Kokoro-82M Browser Local TTS",
  "Supertonic 3 Browser Local TTS",
  "am_michael Kokoro Voice",
  "TTS Mixed Voice Models",
  "AI Voice Design",
  "Free ElevenLabs Alternative",
  "Edge-TTS Alternative",
  "Multilingual Text to Speech MP3",
];

const LOCALIZED_PUBLIC_PREFIXES = [
  "/",
  "/pricing",
  "/blog",
  "/voices",
  "/models",
  "/alternatives",
  "/privacy",
  "/terms",
] as const;

/**
 * Normalizes a path to always start with "/" and have no trailing slash (except "/").
 */
export function normalizePath(path: string): string {
  if (!path || path === "/") return "/";
  const withSlash = path.startsWith("/") ? path : `/${path}`;
  return withSlash.replace(/\/+$/, "") || "/";
}

/**
 * Strips the "/en" prefix from a pathname to get the base (Chinese default) path.
 */
export function stripLocalePrefix(pathname: string): string {
  const normalized = normalizePath(pathname);
  if (normalized === "/en") return "/";
  if (normalized.startsWith("/en/")) {
    return normalized.slice(3) || "/";
  }
  return normalized;
}

/**
 * Detects whether a pathname belongs to the English route tree (`/en` or `/en/...`).
 */
export function isEnglishPathname(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  const normalized = normalizePath(pathname);
  return normalized === "/en" || normalized.startsWith("/en/");
}

/**
 * Detects whether a pathname belongs to the Korean-only route tree (`/ko` or `/ko/...`).
 */
export function isKoreanPathname(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  const normalized = normalizePath(pathname);
  return normalized === "/ko" || normalized.startsWith("/ko/");
}

/**
 * Checks whether a pathname has an indexable bilingual counterpart (`/en/...`).
 */
export function isLocalizedPublicPath(pathname: string): boolean {
  const base = stripLocalePrefix(pathname);
  if (base === "/") return true;
  return LOCALIZED_PUBLIC_PREFIXES.some(
    (prefix) =>
      prefix !== "/" && (base === prefix || base.startsWith(`${prefix}/`))
  );
}

/**
 * Converts any internal path (including query string or hash) into the locale-specific path.
 * Private routes (`/history`, `/admin`, `/api/*`) remain unprefixed.
 */
export function localizePath(href: string, locale: Locale): string {
  if (!href || href.startsWith("http://") || href.startsWith("https://") || href.startsWith("mailto:") || href.startsWith("#")) {
    return href;
  }

  const hashIdx = href.indexOf("#");
  const hash = hashIdx >= 0 ? href.slice(hashIdx) : "";
  const withoutHash = hashIdx >= 0 ? href.slice(0, hashIdx) : href;

  const queryIdx = withoutHash.indexOf("?");
  const query = queryIdx >= 0 ? withoutHash.slice(queryIdx) : "";
  const rawPath = queryIdx >= 0 ? withoutHash.slice(0, queryIdx) : withoutHash;

  const base = stripLocalePrefix(rawPath);
  if (!isLocalizedPublicPath(base)) {
    return `${base}${query}${hash}`;
  }

  if (locale === "en") {
    const enPath = base === "/" ? "/en" : `/en${base}`;
    return `${enPath}${query}${hash}`;
  }

  return `${base}${query}${hash}`;
}

/**
 * Builds canonical + bilingual hreflang alternates (`zh-CN`, `en-US`, `x-default`).
 */
export function buildLocaleAlternates(
  basePath: string,
  locale: Locale
): NonNullable<Metadata["alternates"]> {
  const siteUrl = getSiteUrl();
  const normalized = stripLocalePrefix(basePath);
  const zhUrl = normalized === "/" ? `${siteUrl}/` : `${siteUrl}${normalized}`;
  const enUrl = normalized === "/" ? `${siteUrl}/en` : `${siteUrl}/en${normalized}`;

  return {
    canonical: locale === "en" ? enUrl : zhUrl,
    languages: {
      "zh-CN": zhUrl,
      "en-US": enUrl,
      "x-default": enUrl,
    },
  };
}

/**
 * Builds sitemap-ready hreflang language map for a base path.
 */
export function buildSitemapLanguages(basePath: string): Record<string, string> {
  const siteUrl = getSiteUrl();
  const normalized = stripLocalePrefix(basePath);
  const zhUrl = normalized === "/" ? `${siteUrl}/` : `${siteUrl}${normalized}`;
  const enUrl = normalized === "/" ? `${siteUrl}/en` : `${siteUrl}/en${normalized}`;
  return {
    "zh-CN": zhUrl,
    "en-US": enUrl,
  };
}

/**
 * Builds Metadata for the Home / Studio page in either locale.
 */
export function buildHomeMetadata(locale: Locale): Metadata {
  const isEn = locale === "en";
  const siteUrl = getSiteUrl();

  return {
    title: isEn
      ? "VoxoraTTS — Free & Paid AI Text-to-Speech Studio (100+ Voices)"
      : "VoxoraTTS — 免费 & 收费在线 AI 语音合成工作室（100+ 多语种音色）| Free AI TTS",
    description: isEn
      ? "Free & paid online AI Text-to-Speech studio with 100+ multilingual voices: free Google Cloud Chirp 3: HD, Neural2, WaveNet & Browser-Local Kokoro-82M TTS, plus Xiaomi MiMo-V2.5-TTS (Voice Design) and BreezeBlue v2 (Audio Tags). Claim 100 free trial credits."
      : "VoxoraTTS 提供免费 Google Cloud Chirp 3: HD / Neural2 / WaveNet / 浏览器本地 Kokoro-82M TTS 与收费小米 MiMo-V2.5-TTS（文字捏声）、BreezeBlue v2（情感音频标签），支持 100+ 多语种音色与 MP3 下载，注册即赠 100 试用积分。",
    keywords: isEn ? SITE_KEYWORDS_EN : SITE_KEYWORDS,
    alternates: {
      ...buildLocaleAlternates("/", locale),
      types: {
        "application/rss+xml": `${siteUrl}/feed.xml`,
      },
    },
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      locale: isEn ? "en_US" : "zh_CN",
      alternateLocale: isEn ? ["zh_CN"] : ["en_US"],
      url: isEn ? `${siteUrl}/en` : `${siteUrl}/`,
      title: isEn
        ? "VoxoraTTS — Free & Paid AI Text-to-Speech Studio (100+ Voices)"
        : "VoxoraTTS — 免费 & 收费在线 AI 语音合成（100+ 音色）| Free AI TTS",
      description: isEn
        ? "100+ multilingual AI voices: free Google Chirp 3: HD, WaveNet & Browser-Local Kokoro-82M (0 credits), plus Xiaomi MiMo-V2.5 Voice Design & BreezeBlue v2 Audio Tags. 100 free signup trial credits."
        : "100+ 多语种 AI 配音：免费 Chirp 3: HD / WaveNet / 浏览器本地 Kokoro-82M（0 积分），收费小米 MiMo-V2.5 文字捏声与 BreezeBlue v2 情感音频标签，注册赠 100 试用积分。",
      images: [
        {
          url: "/og-cover.png",
          width: 1200,
          height: 630,
          type: "image/png",
          alt: "VoxoraTTS — Free & Paid AI Text-to-Speech Studio",
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: isEn
        ? "VoxoraTTS — Free & Paid AI Text-to-Speech Studio"
        : "VoxoraTTS — 免费 & 收费在线 AI 语音合成工作室",
      description: isEn
        ? "100+ multilingual voices across Google Chirp 3: HD, WaveNet, Browser-Local Kokoro-82M, Xiaomi MiMo-V2.5-TTS & BreezeBlue v2. Claim 100 free trial credits on signup."
        : "100+ 多语种音色：免费 Google Chirp 3: HD / WaveNet / 本地 Kokoro-82M，收费 MiMo-V2.5 文字捏声与 BreezeBlue v2 情感标签，注册送 100 积分。",
      images: ["/og-cover.png"],
    },
  };
}

/**
 * Builds Metadata for the Pricing page in either locale.
 */
export function buildPricingMetadata(locale: Locale): Metadata {
  const isEn = locale === "en";
  const siteUrl = getSiteUrl();

  return {
    title: isEn ? "Plans & Pricing — Free Forever & Pay-As-You-Go AI TTS" : "套餐与定价 · 免费版与积分包对比",
    description: isEn
      ? "Compare VoxoraTTS Free Plan ($0 forever with Google Chirp 3: HD, Neural2, WaveNet & Kokoro TTS + 100 free signup trial credits) against Starter Pack ($9), Creator Pack ($29), and Pro Monthly ($19/mo)."
      : "对比 VoxoraTTS 免费版（Google Chirp 3: HD / WaveNet / 开源 Kokoro TTS + 注册赠 100 积分，云端保存 1 天）与收费版（小米 MiMo-V2.5-TTS / BreezeBlue v2，积分包 $9/$29 与月度会员 $19/月，云端保留 30 天）。",
    alternates: buildLocaleAlternates("/pricing", locale),
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      locale: isEn ? "en_US" : "zh_CN",
      alternateLocale: isEn ? ["zh_CN"] : ["en_US"],
      url: isEn ? `${siteUrl}/en/pricing` : `${siteUrl}/pricing`,
      title: isEn
        ? "VoxoraTTS Pricing — Free Forever & Credit Packs"
        : "VoxoraTTS 套餐与定价 — 免费高清配音与弹性积分包",
      description: isEn
        ? "0-credit free tiers for Google Chirp 3: HD & Kokoro TTS, 100 free signup trial credits, and transparent pay-as-you-go packs for MiMo-V2.5 & BreezeBlue v2."
        : "免费基础版与海量版 0 积分畅用，注册赠 100 试用积分，积分包永不过期，失败自动退款。",
      images: [
        {
          url: "/og-cover.png",
          width: 1200,
          height: 630,
          type: "image/png",
          alt: "VoxoraTTS Pricing Plans",
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: isEn ? "VoxoraTTS Plans & Pricing" : "VoxoraTTS 套餐与定价",
      description: isEn
        ? "Free forever AI TTS + 100 free trial credits on signup. Starter Pack $9, Pro Monthly $19/mo, Creator Pack $29."
        : "永久免费 AI 配音 + 注册赠 100 试用积分，积分包 $9 起，月度会员 $19/月。",
      images: ["/og-cover.png"],
    },
  };
}

/**
 * Builds JSON-LD structured data for the Pricing page (OfferCatalog + FAQPage + BreadcrumbList).
 */
export function buildPricingJsonLd(locale: Locale) {
  const isEn = locale === "en";
  const siteUrl = getSiteUrl();
  const pageUrl = isEn ? `${siteUrl}/en/pricing` : `${siteUrl}/pricing`;

  return [
    {
      "@context": "https://schema.org",
      "@type": "WebPage",
      name: isEn ? "VoxoraTTS Plans & Pricing" : "VoxoraTTS 套餐与定价",
      url: pageUrl,
      inLanguage: isEn ? "en-US" : "zh-CN",
      mainEntity: {
        "@type": "SoftwareApplication",
        name: SITE_NAME,
        applicationCategory: "MultimediaApplication",
        operatingSystem: "Web",
        url: siteUrl,
        offers: [
          {
            "@type": "Offer",
            name: isEn ? "Free Plan ($0 Forever + 100 Trial Credits)" : "免费版（永久 $0 + 注册赠 100 试用积分）",
            price: "0",
            priceCurrency: "USD",
            availability: "https://schema.org/InStock",
            url: pageUrl,
          },
          {
            "@type": "Offer",
            name: isEn ? "Starter Pack (500 Credits, Never Expire)" : "入门积分包（500 积分，永不过期）",
            price: "9",
            priceCurrency: "USD",
            availability: "https://schema.org/InStock",
            url: pageUrl,
          },
          {
            "@type": "Offer",
            name: isEn ? "Pro Monthly (1,500 Credits / Month, Ad-Free)" : "月度会员（1,500 积分/月，100% 无广告）",
            price: "19",
            priceCurrency: "USD",
            availability: "https://schema.org/InStock",
            url: pageUrl,
          },
          {
            "@type": "Offer",
            name: isEn ? "Creator Pack (2,000 Credits, Never Expire)" : "创作者积分包（2,000 积分，永不过期）",
            price: "29",
            priceCurrency: "USD",
            availability: "https://schema.org/InStock",
            url: pageUrl,
          },
        ],
      },
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        {
          "@type": "ListItem",
          position: 1,
          name: isEn ? "Home" : "首页",
          item: isEn ? `${siteUrl}/en` : `${siteUrl}/`,
        },
        {
          "@type": "ListItem",
          position: 2,
          name: isEn ? "Pricing" : "套餐与定价",
          item: pageUrl,
        },
      ],
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: isEn
        ? [
            {
              "@type": "Question",
              name: "How are paid credits calculated for Xiaomi MiMo-V2.5-TTS and BreezeBlue v2?",
              acceptedAnswer: {
                "@type": "Answer",
                text: "Paid synthesis uses weighted billing: each CJK character equals 2 units, each Latin character or symbol equals 1 unit, and credits = ceil(units / 10). Repeat cache hits cost 0 credits, and failed upstream requests are automatically refunded in full.",
              },
            },
            {
              "@type": "Question",
              name: "Do one-time credit packs expire?",
              acceptedAnswer: {
                "@type": "Answer",
                text: "No. Starter Pack (500 credits for $9) and Creator Pack (2,000 credits for $29) credits never expire, and unlock 30-day cloud MP3 history retention.",
              },
            },
            {
              "@type": "Question",
              name: "What is included in the VoxoraTTS Free Plan?",
              acceptedAnswer: {
                "@type": "Answer",
                text: "The Free Plan costs $0 forever and includes Free Basic (Google Cloud Chirp 3: HD & Neural2, up to 500 chars/request) and Free Massive (Google WaveNet/Standard & Open-Source Kokoro TTS, up to 800 chars/request) at 0 credits, plus 100 free signup trial credits with no credit card required.",
              },
            },
          ]
        : [
            {
              "@type": "Question",
              name: "小米 MiMo-V2.5-TTS 与 BreezeBlue v2 收费模型如何按积分计费？",
              acceptedAnswer: {
                "@type": "Answer",
                text: "收费模型采用透明加权计费：每个中日韩汉字按 2 计费单位，英文及符号按 1 计费单位，消耗积分 = ceil(总计费单位 / 10)。命中缓存 0 积分秒出，若上游合成失败系统自动全额退还积分。",
              },
            },
            {
              "@type": "Question",
              name: "一次性购买的积分包会过期吗？",
              acceptedAnswer: {
                "@type": "Answer",
                text: "不会。入门积分包（$9 / 500 积分）与创作者积分包（$29 / 2,000 积分）均永久有效，并享 30 天云端 MP3 音频历史留存。",
              },
            },
            {
              "@type": "Question",
              name: "免费版无需付费能用哪些模型？",
              acceptedAnswer: {
                "@type": "Answer",
                text: "免费版永久 $0：包含免费基础版（Google Cloud Chirp 3: HD 与 Neural2，单次最高 500 字）和免费海量版（Google WaveNet / Standard 与开源 Kokoro TTS，单次最高 800 字），均消耗 0 积分；免费注册还赠送 100 限定试用积分体验收费模型，无需绑卡。",
              },
            },
          ],
    },
  ];
}
