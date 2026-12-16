import type { Metadata } from "next";
import type { Locale } from "@/lib/i18n";
import type { BlogPost } from "@/lib/blog/types";
import { buildLocaleAlternates, getSiteUrl, SITE_NAME } from "@/lib/seo";

export function buildBlogIndexMetadata(locale: Locale): Metadata {
  const isEn = locale === "en";
  const siteUrl = getSiteUrl();
  const pageUrl = isEn ? `${siteUrl}/en/blog` : `${siteUrl}/blog`;

  return {
    title: isEn
      ? "TTS Model Reviews & AI Voiceover Blog"
      : "TTS 模型评测与 AI 配音博客 | TTS Models & Voice Blog",
    description: isEn
      ? "In-depth AI Text-to-Speech model benchmarks and creator guides comparing Google Cloud Chirp 3: HD, Neural2, WaveNet, Xiaomi MiMo-V2.5-TTS, BreezeBlue v2, Kokoro-82M, and CosyVoice."
      : "AI 语音合成（TTS）深度评测与实战指南：对比 Google Chirp 3: HD、Neural2、WaveNet、小米 MiMo-V2.5-TTS、BreezeBlue v2、Kokoro-82M 与 CosyVoice，分享配音技巧与音色选型经验。",
    alternates: {
      ...buildLocaleAlternates("/blog", locale),
      types: {
        "application/rss+xml": `${siteUrl}/feed.xml`,
      },
    },
    openGraph: {
      type: "website",
      url: pageUrl,
      siteName: SITE_NAME,
      locale: isEn ? "en_US" : "zh_CN",
      alternateLocale: isEn ? ["zh_CN"] : ["en_US"],
      title: isEn
        ? "VoxoraTTS Blog — AI Text-to-Speech Models & Guides"
        : "VoxoraTTS 语音博客 — AI 文字转语音模型评测与实战",
      description: isEn
        ? "In-depth comparisons of Google Chirp 3: HD, Xiaomi MiMo-V2.5-TTS, BreezeBlue v2, Kokoro-82M, and AI voiceover workflows."
        : "深度对比 Google Chirp 3: HD、小米 MiMo-V2.5-TTS、BreezeBlue v2、Kokoro-82M 与 AI 配音工作流。",
      images: [
        {
          url: "/og-cover.png",
          width: 1200,
          height: 630,
          type: "image/png",
          alt: "VoxoraTTS Blog — AI Text-to-Speech Models & Guides",
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: isEn
        ? "VoxoraTTS Blog — AI TTS Models & Guides"
        : "VoxoraTTS 语音博客 — TTS 模型评测",
      description: isEn
        ? "Benchmarks and guides for Google Chirp 3: HD, Xiaomi MiMo-V2.5-TTS, BreezeBlue v2, and Kokoro-82M."
        : "Google Chirp 3: HD、小米 MiMo-V2.5-TTS、BreezeBlue v2 与 Kokoro-82M 深度评测与实战指南。",
      images: ["/og-cover.png"],
    },
  };
}

export function buildBlogIndexJsonLd(posts: BlogPost[], locale: Locale) {
  const isEn = locale === "en";
  const siteUrl = getSiteUrl();
  const baseUrl = isEn ? `${siteUrl}/en/blog` : `${siteUrl}/blog`;

  return {
    "@context": "https://schema.org",
    "@type": "Blog",
    name: isEn ? "VoxoraTTS Blog" : "VoxoraTTS 语音博客",
    url: baseUrl,
    inLanguage: isEn ? "en-US" : "zh-CN",
    image: `${siteUrl}/og-cover.png`,
    publisher: {
      "@type": "Organization",
      name: SITE_NAME,
      url: siteUrl,
      logo: {
        "@type": "ImageObject",
        url: `${siteUrl}/logo.png`,
        width: 512,
        height: 512,
      },
    },
    description: isEn
      ? "AI Text-to-Speech model reviews, comparisons, and creator voiceover workflows."
      : "AI 语音合成（TTS）模型评测、横评对比与创作者配音实战指南。",
    blogPost: posts.slice(0, 20).map((post) => ({
      "@type": "BlogPosting",
      headline: isEn ? post.en.title : post.zh.title,
      alternativeHeadline: isEn ? post.zh.title : post.en.title,
      url: `${baseUrl}/${post.slug}`,
      datePublished: post.publishedAt,
      author: {
        "@type": "Organization",
        name: post.author,
      },
    })),
  };
}

export function buildBlogPostMetadata(post: BlogPost, locale: Locale): Metadata {
  const isEn = locale === "en";
  const loc = isEn ? post.en : post.zh;
  const siteUrl = getSiteUrl();
  const canonical = isEn
    ? `${siteUrl}/en/blog/${post.slug}`
    : `${siteUrl}/blog/${post.slug}`;
  const ogImageUrl = isEn
    ? `${siteUrl}/en/blog/${post.slug}/opengraph-image`
    : `${siteUrl}/blog/${post.slug}/opengraph-image`;

  return {
    title: loc.seoTitle,
    description: loc.seoDescription,
    keywords: Array.from(new Set([...loc.keywords, ...post.tags])),
    alternates: buildLocaleAlternates(`/blog/${post.slug}`, locale),
    openGraph: {
      type: "article",
      url: canonical,
      siteName: SITE_NAME,
      locale: isEn ? "en_US" : "zh_CN",
      alternateLocale: isEn ? ["zh_CN"] : ["en_US"],
      title: loc.title,
      description: loc.seoDescription,
      publishedTime: `${post.publishedAt}T00:00:00.000Z`,
      modifiedTime: `${post.updatedAt ?? post.publishedAt}T00:00:00.000Z`,
      tags: post.tags,
      images: [
        {
          url: ogImageUrl,
          width: 1200,
          height: 630,
          type: "image/png",
          alt: loc.title,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: loc.seoTitle,
      description: loc.seoDescription,
      images: [ogImageUrl],
    },
  };
}

export function buildBlogPostJsonLd(post: BlogPost, locale: Locale) {
  const isEn = locale === "en";
  const loc = isEn ? post.en : post.zh;
  const altLoc = isEn ? post.zh : post.en;
  const siteUrl = getSiteUrl();
  const canonical = isEn
    ? `${siteUrl}/en/blog/${post.slug}`
    : `${siteUrl}/blog/${post.slug}`;
  const ogImageUrl = isEn
    ? `${siteUrl}/en/blog/${post.slug}/opengraph-image`
    : `${siteUrl}/blog/${post.slug}/opengraph-image`;

  return [
    {
      "@context": "https://schema.org",
      "@type": "BlogPosting",
      headline: loc.title,
      alternativeHeadline: altLoc.title,
      description: loc.seoDescription,
      image: ogImageUrl,
      datePublished: `${post.publishedAt}T00:00:00.000Z`,
      dateModified: `${post.updatedAt ?? post.publishedAt}T00:00:00.000Z`,
      inLanguage: isEn ? "en-US" : "zh-CN",
      url: canonical,
      mainEntityOfPage: {
        "@type": "WebPage",
        "@id": canonical,
      },
      author: {
        "@type": "Organization",
        name: post.author,
        url: siteUrl,
      },
      publisher: {
        "@type": "Organization",
        name: SITE_NAME,
        url: siteUrl,
        logo: {
          "@type": "ImageObject",
          url: `${siteUrl}/logo.png`,
          width: 512,
          height: 512,
        },
      },
      keywords: [...loc.keywords, ...post.tags].join(", "),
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
          name: isEn ? "Blog" : "博客",
          item: isEn ? `${siteUrl}/en/blog` : `${siteUrl}/blog`,
        },
        {
          "@type": "ListItem",
          position: 3,
          name: loc.title,
          item: canonical,
        },
      ],
    },
    ...(loc.faqs.length > 0
      ? [
          {
            "@context": "https://schema.org",
            "@type": "FAQPage",
            mainEntity: loc.faqs.map((faq) => ({
              "@type": "Question",
              name: faq.question,
              acceptedAnswer: {
                "@type": "Answer",
                text: faq.answer,
              },
            })),
          },
        ]
      : []),
  ];
}

export function buildKoreanBlogIndexMetadata(): Metadata {
  const siteUrl = getSiteUrl();
  const pageUrl = `${siteUrl}/ko/blog`;

  return {
    title: "무료 한국어 TTS 블로그 · AI 음성 합성 가이드 & 모델 비교",
    description:
      "한국어 전용 AI 텍스트 음성 변환(TTS) 실전 가이드: 무료 한국어 음성 14종 비교(Google Chirp 3: HD, WaveNet, Neural2), 브라우저 로컬 Supertonic 3 오프라인 합성, 쇼츠·릴스 더빙 팁.",
    keywords: [
      "무료 한국어 TTS",
      "한국어 AI 음성 생성기",
      "Supertonic 3 한국어",
      "구글 Chirp 3 HD 한국어",
      "유튜브 쇼츠 AI 더빙",
      "클로바더빙 무료 대안",
    ],
    alternates: {
      canonical: pageUrl,
      languages: {
        "ko-KR": pageUrl,
        ko: pageUrl,
      },
    },
    openGraph: {
      type: "website",
      url: pageUrl,
      siteName: SITE_NAME,
      locale: "ko_KR",
      title: "VoxoraTTS 한국어 TTS 블로그 — 무료 AI 성우·모델 비교 가이드",
      description:
        "회원가입 없이 바로 쓰는 14종 무료 한국어 AI 음성과 브라우저 로컬 Supertonic 3 44.1 kHz 오프라인 합성 가이드.",
      images: [
        {
          url: "/og-cover.png",
          width: 1200,
          height: 630,
          type: "image/png",
          alt: "VoxoraTTS 한국어 TTS 블로그",
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: "VoxoraTTS 한국어 TTS 블로그 · 무료 AI 음성 가이드",
      description:
        "Google Chirp 3: HD, WaveNet, Supertonic 3 브라우저 로컬 한국어 TTS 비교 및 쇼츠 더빙 워크플로우.",
      images: ["/og-cover.png"],
    },
  };
}

export function buildKoreanBlogIndexJsonLd(posts: import("@/lib/blog/types").KoreanBlogPost[]) {
  const siteUrl = getSiteUrl();
  const baseUrl = `${siteUrl}/ko/blog`;

  return {
    "@context": "https://schema.org",
    "@type": "Blog",
    name: "VoxoraTTS 한국어 TTS 블로그",
    url: baseUrl,
    inLanguage: "ko-KR",
    image: `${siteUrl}/og-cover.png`,
    publisher: {
      "@type": "Organization",
      name: SITE_NAME,
      url: siteUrl,
      logo: {
        "@type": "ImageObject",
        url: `${siteUrl}/logo.png`,
        width: 512,
        height: 512,
      },
    },
    description:
      "한국어 사용자를 위한 무료 AI TTS 모델 비교, 브라우저 로컬 Supertonic 3 가이드 및 유튜브 쇼츠·릴스 더빙 팁.",
    blogPost: posts.slice(0, 20).map((post) => ({
      "@type": "BlogPosting",
      headline: post.ko.title,
      url: `${baseUrl}/${post.slug}`,
      datePublished: post.publishedAt,
      inLanguage: "ko-KR",
      author: {
        "@type": "Organization",
        name: post.author,
      },
    })),
  };
}

export function buildKoreanBlogPostMetadata(
  post: import("@/lib/blog/types").KoreanBlogPost
): Metadata {
  const loc = post.ko;
  const siteUrl = getSiteUrl();
  const canonical = `${siteUrl}/ko/blog/${post.slug}`;

  return {
    title: loc.seoTitle,
    description: loc.seoDescription,
    keywords: Array.from(new Set([...loc.keywords, ...post.tags])),
    alternates: {
      canonical,
      languages: {
        "ko-KR": canonical,
        ko: canonical,
      },
    },
    openGraph: {
      type: "article",
      url: canonical,
      siteName: SITE_NAME,
      locale: "ko_KR",
      title: loc.title,
      description: loc.seoDescription,
      publishedTime: `${post.publishedAt}T00:00:00.000Z`,
      modifiedTime: `${post.updatedAt ?? post.publishedAt}T00:00:00.000Z`,
      tags: post.tags,
      images: [
        {
          url: "/og-cover.png",
          width: 1200,
          height: 630,
          type: "image/png",
          alt: loc.title,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: loc.seoTitle,
      description: loc.seoDescription,
      images: ["/og-cover.png"],
    },
  };
}

export function buildKoreanBlogPostJsonLd(
  post: import("@/lib/blog/types").KoreanBlogPost
) {
  const loc = post.ko;
  const siteUrl = getSiteUrl();
  const canonical = `${siteUrl}/ko/blog/${post.slug}`;

  return [
    {
      "@context": "https://schema.org",
      "@type": "BlogPosting",
      headline: loc.title,
      description: loc.seoDescription,
      image: `${siteUrl}/og-cover.png`,
      datePublished: `${post.publishedAt}T00:00:00.000Z`,
      dateModified: `${post.updatedAt ?? post.publishedAt}T00:00:00.000Z`,
      inLanguage: "ko-KR",
      url: canonical,
      mainEntityOfPage: {
        "@type": "WebPage",
        "@id": canonical,
      },
      author: {
        "@type": "Organization",
        name: post.author,
        url: siteUrl,
      },
      publisher: {
        "@type": "Organization",
        name: SITE_NAME,
        url: siteUrl,
        logo: {
          "@type": "ImageObject",
          url: `${siteUrl}/logo.png`,
          width: 512,
          height: 512,
        },
      },
      keywords: [...loc.keywords, ...post.tags].join(", "),
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        {
          "@type": "ListItem",
          position: 1,
          name: "홈",
          item: `${siteUrl}/en`,
        },
        {
          "@type": "ListItem",
          position: 2,
          name: "한국어 블로그",
          item: `${siteUrl}/ko/blog`,
        },
        {
          "@type": "ListItem",
          position: 3,
          name: loc.title,
          item: canonical,
        },
      ],
    },
    ...(loc.faqs.length > 0
      ? [
          {
            "@context": "https://schema.org",
            "@type": "FAQPage",
            mainEntity: loc.faqs.map((faq) => ({
              "@type": "Question",
              name: faq.question,
              acceptedAnswer: {
                "@type": "Answer",
                text: faq.answer,
              },
            })),
          },
        ]
      : []),
  ];
}

