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
  voiceCount: 109,
  voiceCountLabel: "100+",
  freeBasicMaxChars: 500,
  freeMassiveMaxChars: 800,
  browserLocalMaxChars: 3000,
  localSupertonicLanguages: 31,
  localSupertonicCacheMb: 398,
  localKokoroCacheMb: 92,
  freeDailySignedIn: 30,
  paidMaxChars: 5000,
  breezeMaxChars: 1000,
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
      ? "VoxoraTTS — Free Browser & Cloud AI Text-to-Speech (31+ Languages)"
      : "VoxoraTTS — 免费本地离线 & 云端多模型 AI 语音合成工作室（31+ 语种）",
    description: isEn
      ? "Free & paid AI TTS studio: no-login browser-local Supertonic 3 (31 languages, 3,000 chars, 44.1 kHz WAV) & Kokoro-82M (8 EN voices, 3,000 chars, 24 kHz WAV), plus cloud Google Chirp 3: HD/Neural2/WaveNet (free account, 500–800 chars MP3), Xiaomi MiMo-V2.5 & BreezeBlue v2 (100 trial credits)."
      : "聚合多模型 AI 语音合成：免登录浏览器本地 Supertonic 3（31 语种、3,000 字、44.1 kHz WAV）与 Kokoro-82M（8 款英音、3,000 字、24 kHz WAV）；免费登录即用 Google Chirp 3: HD / Neural2 / WaveNet（500–800 字 MP3）；收费小米 MiMo-V2.5 与 BreezeBlue v2（注册赠 100 积分）。",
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
        ? "VoxoraTTS — Free Local & Cloud AI TTS (Supertonic 3, Kokoro, Chirp 3)"
        : "VoxoraTTS — 免费本地离线 & 云端 AI 配音（Supertonic 3 / Kokoro / Chirp 3）",
      description: isEn
        ? "No-login browser-local Supertonic 3 (31 langs, 3,000 chars, 44.1 kHz WAV) & Kokoro-82M (3,000 chars, 24 kHz WAV), plus Google Chirp 3: HD (free account, MP3), MiMo-V2.5 & BreezeBlue v2 (100 trial credits)."
        : "免登录本地离线 Supertonic 3（31 语种 3,000 字 44.1 kHz WAV）与 Kokoro-82M（3,000 字），免费登录即用 Google Chirp 3: HD / WaveNet（MP3），注册赠 100 积分试用 MiMo-V2.5 与 BreezeBlue v2。",
      images: [
        {
          url: "/og-cover.png",
          width: 1200,
          height: 630,
          type: "image/png",
          alt: "VoxoraTTS — Free Local & Cloud AI Text-to-Speech Studio",
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: isEn
        ? "VoxoraTTS — Free Local & Cloud AI Text-to-Speech Studio"
        : "VoxoraTTS — 免费本地离线 & 云端 AI 语音合成工作室",
      description: isEn
        ? "No-login browser-local Supertonic 3 (31 langs, 3,000 chars WAV) & Kokoro-82M (3,000 chars WAV), plus cloud Google Chirp 3: HD, MiMo-V2.5 & BreezeBlue v2."
        : "免登录本地 Supertonic 3（31 语种 3,000 字 WAV）与 Kokoro-82M（3,000 字 WAV），云端 Chirp 3: HD / MiMo-V2.5 / BreezeBlue v2 注册赠 100 积分。",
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
      ? "Compare VoxoraTTS Free Plan ($0 forever: no-login browser-local Supertonic 3 & Kokoro-82M up to 3,000 chars WAV, plus cloud Google Chirp 3: HD/WaveNet 500–800 chars MP3 with free account + 100 trial credits) against Starter ($9), Creator ($29), and Pro ($19/mo)."
      : "对比 VoxoraTTS 免费版（永久 $0：免登录本地 Supertonic 3 / Kokoro-82M 最高 3,000 字 WAV；免费登录即享 Google Chirp 3: HD / WaveNet 500–800 字 MP3 + 100 试用积分）与收费版（积分包 $9/$29、月度会员 $19/月，云端保留 30 天）。",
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
        ? "0-credit browser-local Supertonic 3 & Kokoro-82M (no login, 3,000 chars WAV), free cloud Google Chirp 3: HD (free account, MP3), 100 trial credits & pay-as-you-go packs."
        : "免登录本地离线 3,000 字 WAV 0 积分无限用，免费登录享云端 Chirp 3: HD / WaveNet，注册赠 100 试用积分，积分包永不过期。",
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
        ? "Free forever local & cloud AI TTS + 100 trial credits on signup. Starter Pack $9, Pro Monthly $19/mo, Creator Pack $29."
        : "永久免费本地与云端 AI 配音 + 注册赠 100 试用积分，积分包 $9 起，月度会员 $19/月。",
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
            name: isEn ? "Starter Pack (10,000 Credits, Never Expire)" : "入门积分包（10,000 积分，永不过期）",
            price: "9",
            priceCurrency: "USD",
            availability: "https://schema.org/InStock",
            url: pageUrl,
          },
          {
            "@type": "Offer",
            name: isEn ? "Pro Monthly (30,000 Credits / Month, Ad-Free)" : "月度会员（30,000 积分/月，100% 无广告）",
            price: "19",
            priceCurrency: "USD",
            availability: "https://schema.org/InStock",
            url: pageUrl,
          },
          {
            "@type": "Offer",
            name: isEn ? "Creator Pack (40,000 Credits, Never Expire)" : "创作者积分包（40,000 积分，永不过期）",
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
                text: "No. Starter Pack (10,000 credits for $9) and Creator Pack (40,000 credits for $29) credits never expire, and unlock 30-day cloud MP3 history retention.",
              },
            },
            {
              "@type": "Question",
              name: "What is included in the VoxoraTTS Free Plan, and is login required?",
              acceptedAnswer: {
                "@type": "Answer",
                text: "No login is required for browser-local offline models: Supertonic 3 (31 languages, 44.1 kHz WAV, up to 3,000 chars) and Kokoro-82M (8 US/UK English voices, 24 kHz WAV, up to 3,000 chars) run unlimited at 0 credits. Cloud Google TTS (Chirp 3: HD & Neural2 up to 500 chars; WaveNet/Standard up to 800 chars, 24 kHz MP3) is also 0 credits and requires a free account (30 requests/day + 100 trial credits for paid models).",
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
                text: "不会。入门积分包（$9 / 10,000 积分）与创作者积分包（$29 / 40,000 积分）均永久有效，并享 30 天云端 MP3 音频历史留存。",
              },
            },
            {
              "@type": "Question",
              name: "免费版有哪些模型？哪些免登录、哪些需要登录？",
              acceptedAnswer: {
                "@type": "Answer",
                text: "浏览器本地离线版完全免登录、0 积分、无服务端次数限制：Supertonic 3（31 语种、44.1 kHz WAV、单次最高 3,000 字）与 Kokoro-82M（8 款美/英音、24 kHz WAV、单次最高 3,000 字）。云端免费 Google TTS（Chirp 3: HD / Neural2 500 字，WaveNet / Standard 800 字，24 kHz MP3）同样 0 积分，需免费注册/登录后使用（每日 30 次，并赠 100 试用积分体验收费模型）。",
              },
            },
          ],
    },
  ];
}
