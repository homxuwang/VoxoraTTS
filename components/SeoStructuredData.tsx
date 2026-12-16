import type { Locale } from "@/lib/i18n";
import { getSiteUrl, SITE_FACTS, SITE_NAME } from "@/lib/seo";

/**
 * Server-rendered JSON-LD structured data for SEO (Google Rich Snippets)
 * and GEO (ChatGPT Search, Perplexity, Claude Search, Google AI Overviews).
 */
export function SeoStructuredData({ locale = "zh" }: { locale?: Locale }) {
  const siteUrl = getSiteUrl();
  const isEn = locale === "en";
  const pageUrl = isEn ? `${siteUrl}/en` : `${siteUrl}/`;
  const pricingUrl = isEn ? `${siteUrl}/en/pricing` : `${siteUrl}/pricing`;

  const organizationSchema = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: SITE_NAME,
    url: siteUrl,
    logo: {
      "@type": "ImageObject",
      url: `${siteUrl}/logo.png`,
      width: 512,
      height: 512,
    },
    image: `${siteUrl}/logo.png`,
    sameAs: [SITE_FACTS.githubUrl],
  };

  const websiteSchema = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: SITE_NAME,
    url: pageUrl,
    inLanguage: isEn ? "en-US" : "zh-CN",
    publisher: {
      "@type": "Organization",
      name: SITE_NAME,
      url: siteUrl,
    },
  };

  const softwareAppSchema = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: SITE_NAME,
    alternateName: ["VoxoraTTS AI 配音", "VoxoraTTS Text-to-Speech"],
    url: pageUrl,
    logo: `${siteUrl}/logo.png`,
    image: `${siteUrl}/og-cover.png`,
    applicationCategory: "MultimediaApplication",
    operatingSystem: "Web",
    inLanguage: isEn
      ? ["en-US", "zh-CN", "ja-JP", "ko-KR", "fr-FR", "de-DE", "es-ES"]
      : ["zh-CN", "en-US", "ja-JP", "ko-KR", "fr-FR", "de-DE", "es-ES"],
    description: isEn
      ? `Free & Paid online AI Text-to-Speech (TTS) studio with ${SITE_FACTS.voiceCountLabel} multilingual voices: free Google Cloud Chirp 3: HD & Neural2 (${SITE_FACTS.freeBasicMaxChars} chars) plus WaveNet / Standard & Open-Source Kokoro TTS (${SITE_FACTS.freeMassiveMaxChars} chars), alongside paid Xiaomi MiMo-V2.5-TTS (Voice Design) and BreezeBlue v2 (inline Audio Tags). Includes ${SITE_FACTS.freeSignupCredits} free signup trial credits.`
      : `免费 & 收费在线 AI 文本转语音（TTS）工作室（${SITE_FACTS.voiceCountLabel} 多语种音色）：免费版提供 Google Cloud Chirp 3: HD / Neural2（${SITE_FACTS.freeBasicMaxChars}字）与 WaveNet / 开源 Kokoro TTS（${SITE_FACTS.freeMassiveMaxChars}字）；收费版支持小米 MiMo-V2.5-TTS 文字捏声与 BreezeBlue v2 情感音频标签，注册即赠 ${SITE_FACTS.freeSignupCredits} 试用积分。`,
    license: "https://www.apache.org/licenses/LICENSE-2.0",
    author: {
      "@type": "Person",
      name: SITE_FACTS.authorName,
      url: SITE_FACTS.authorUrl,
    },
    featureList: [
      `Free Google Cloud Chirp 3: HD & Neural2 voices (up to ${SITE_FACTS.freeBasicMaxChars} characters/request)`,
      `Free Google Cloud WaveNet / Standard & Open-Source Kokoro TTS (up to ${SITE_FACTS.freeMassiveMaxChars} characters/request)`,
      "Paid Xiaomi MiMo-V2.5-TTS with 9 official voices & Voice Design",
      `Paid BreezeBlue v2 expressive characters with inline Audio Tags (${SITE_FACTS.audioTagsEn}; ${SITE_FACTS.audioTagsZh})`,
      "Automatic text language detection with one-click same-style voice matching",
      "Instant MP3 waveform playback and high-speed cloud download",
    ],
    offers: [
      {
        "@type": "Offer",
        name: "Free Plan (100 Free Signup Trial Credits)",
        price: "0",
        priceCurrency: "USD",
        availability: "https://schema.org/InStock",
        url: pricingUrl,
      },
      {
        "@type": "Offer",
        name: "Starter Pack (500 Credits)",
        price: "9",
        priceCurrency: "USD",
        availability: "https://schema.org/InStock",
        url: pricingUrl,
      },
      {
        "@type": "Offer",
        name: "Paid Monthly (1,500 Credits / Month)",
        price: "19",
        priceCurrency: "USD",
        availability: "https://schema.org/InStock",
        url: pricingUrl,
      },
      {
        "@type": "Offer",
        name: "Creator Pack (2,000 Credits)",
        price: "29",
        priceCurrency: "USD",
        availability: "https://schema.org/InStock",
        url: pricingUrl,
      },
    ],
  };

  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: isEn
      ? [
          {
            "@type": "Question",
            name: "Which AI voice models are included in VoxoraTTS Free and Paid plans?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "The Free plan includes two 0-credit tiers: Free Basic powered by Google Cloud Chirp 3: HD and Neural2 (up to 500 characters per request), and Free Massive powered by Google WaveNet/Standard and Open-Source Kokoro-82M TTS (up to 800 characters per request). Paid plans and the 100 free signup trial credits unlock Xiaomi MiMo-V2.5-TTS (with Voice Design) and BreezeBlue v2 (with inline Audio Tags) up to 5,000 characters per request.",
            },
          },
          {
            "@type": "Question",
            name: "What can I do with the 100 free signup trial credits?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "Sign up free via email OTP, Google, or GitHub (no credit card required) to receive 100 trial credits for Xiaomi MiMo-V2.5-TTS (9 official voices plus custom Voice Design) and BreezeBlue v2 expressive characters supporting inline Audio Tags like (laughs), (whispers), (sighs), and Chinese [笑]/[叹气].",
            },
          },
          {
            "@type": "Question",
            name: "Do I need to manually select an input language? Which languages are supported?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "No manual language dropdown is required. VoxoraTTS includes 100+ multilingual voices covering Mandarin Chinese, Taiwanese Mandarin, Cantonese, US/UK/AU English, Japanese, Korean, French, German, and Spanish, with real-time language detection and one-click voice matching. MiMo-V2.5 and BreezeBlue v2 handle mixed-language scripts natively.",
            },
          },
          {
            "@type": "Question",
            name: "How long are generated MP3 files retained in cloud storage?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "Free and anonymous generations are kept for 1 day (24 hours) before automatic cleanup, while Paid users (credit packs or monthly plan) retain cloud history and downloads for 30 days (1 month).",
            },
          },
        ]
      : [
          {
            "@type": "Question",
            name: "VoxoraTTS 免费版提供哪些 AI 语音模型和字数上限？",
            acceptedAnswer: {
              "@type": "Answer",
              text: "VoxoraTTS 免费版分为两个档位，均消耗 0 积分：免费基础版采用 Google Cloud Chirp 3: HD 与 Neural2 自然高清音色（单次最高 500 字）；免费海量版采用 Google Cloud WaveNet / Standard 与开源 Kokoro TTS 接口（单次最高 800 字），适合长文本朗读与高频使用。",
            },
          },
          {
            "@type": "Question",
            name: "免费注册赠送的 100 积分可以用于哪些收费模型？",
            acceptedAnswer: {
              "@type": "Answer",
              text: "通过邮箱验证码、Google 或 GitHub 免费注册后，账户会自动获得 100 限定体验积分（无需绑卡），可直接体验小米 MiMo-V2.5-TTS（含 9 个官方音色与自由文字捏声 Voice Design）以及 BreezeBlue v2 情感角色音色（支持 [笑]、[叹气]、(laughs)、(whispers) 等音频标签）。",
            },
          },
          {
            "@type": "Question",
            name: "合成语音时需要手动选择语言吗？支持哪些语种？",
            acceptedAnswer: {
              "@type": "Answer",
              text: "不需要单独下拉选择语言。平台内置 100+ 多语种音色（覆盖中文普通话、台湾国语、粤语、美/英/澳式英语、日语、韩语、法语、德语、西班牙语），支持实时自动识别输入文本语种并一键切换同风格匹配音色；收费模型 MiMo-V2.5 与 BreezeBlue v2 还天然支持中英混读。",
            },
          },
          {
            "@type": "Question",
            name: "生成的 MP3 音频会在云端保留多久？",
            acceptedAnswer: {
              "@type": "Answer",
              text: "免费及匿名用户的音频在云端保留 1 天（24 小时）后自动清理；付费用户（月度会员或已购积分包）的音频保留 30 天（1 个月），可在历史记录页随时回放与下载。",
            },
          },
        ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(organizationSchema),
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(websiteSchema),
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(softwareAppSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }}
      />
    </>
  );
}
