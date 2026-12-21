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
      ? `Free & Paid online AI Text-to-Speech (TTS) studio with ${SITE_FACTS.voiceCountLabel} multilingual voices: no-login browser-local Supertonic 3 (${SITE_FACTS.localSupertonicLanguages} languages, ${SITE_FACTS.browserLocalMaxChars} chars, 44.1 kHz WAV) & Kokoro-82M (8 US/UK voices, ${SITE_FACTS.browserLocalMaxChars} chars, 24 kHz WAV), cloud Google Chirp 3: HD / Neural2 (${SITE_FACTS.freeBasicMaxChars} chars MP3) & WaveNet / Standard (${SITE_FACTS.freeMassiveMaxChars} chars MP3) with a free account, plus paid Xiaomi MiMo-V2.5-TTS (Voice Design) and BreezeBlue v2 (inline Audio Tags).`
      : `免费本地离线 & 云端多模型 AI 文本转语音（TTS）工作室（${SITE_FACTS.voiceCountLabel} 音色）：免登录浏览器本地 Supertonic 3（${SITE_FACTS.localSupertonicLanguages} 语种、${SITE_FACTS.browserLocalMaxChars} 字、44.1 kHz WAV）与 Kokoro-82M（8 款英音、${SITE_FACTS.browserLocalMaxChars} 字、24 kHz WAV）；免费登录即用 Google Chirp 3: HD / Neural2（${SITE_FACTS.freeBasicMaxChars} 字 MP3）与 WaveNet / Standard（${SITE_FACTS.freeMassiveMaxChars} 字 MP3）；收费版支持小米 MiMo-V2.5-TTS 文字捏声与 BreezeBlue v2 情感音频标签（注册赠 ${SITE_FACTS.freeSignupCredits} 积分）。`,
    license: "https://www.apache.org/licenses/LICENSE-2.0",
    author: {
      "@type": "Person",
      name: SITE_FACTS.authorName,
      url: SITE_FACTS.authorUrl,
    },
    featureList: [
      `No-login Browser-Local Supertonic 3 (99M ONNX, WebGPU/WASM): ${SITE_FACTS.localSupertonicLanguages} languages, up to ${SITE_FACTS.browserLocalMaxChars} chars/run, 44.1 kHz WAV, zero upload`,
      `No-login Browser-Local Kokoro-82M (82M ONNX, WebGPU/WASM): 8 US/UK English voices, up to ${SITE_FACTS.browserLocalMaxChars} chars/run, 24 kHz WAV, zero upload`,
      `Free Cloud Google Chirp 3: HD & Neural2 (free account, 30/day): up to ${SITE_FACTS.freeBasicMaxChars} characters/request, 24 kHz MP3`,
      `Free Cloud Google WaveNet & Standard (free account, 30/day): up to ${SITE_FACTS.freeMassiveMaxChars} characters/request, 24 kHz MP3`,
      `Paid Xiaomi MiMo-V2.5-TTS (up to ${SITE_FACTS.paidMaxChars} chars): 9 official voices & natural-language Voice Design`,
      `Paid BreezeBlue v2 (up to ${SITE_FACTS.breezeMaxChars} chars): expressive characters with inline Audio Tags (${SITE_FACTS.audioTagsEn}; ${SITE_FACTS.audioTagsZh})`,
      "Automatic text language detection with one-click same-style voice matching",
      "Instant waveform playback and MP3/WAV download",
    ],
    offers: [
      {
        "@type": "Offer",
        name: "Free Plan (No-Login Local WAV + Free Account Cloud MP3 + 100 Trial Credits)",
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
            name: "Which AI voice models are free, what are their limits, and which require login?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "Browser-local offline models require NO login, cost 0 credits, and have no daily server cap: Supertonic 3 (99M ONNX, 31 languages, 44.1 kHz WAV, up to 3,000 chars, ~398 MB one-time cache) and Kokoro-82M (82M ONNX, 8 US/UK English voices, 24 kHz WAV, up to 3,000 chars, ~92 MB one-time cache). Cloud Google TTS also costs 0 credits (30/day, 24 kHz MP3) and requires a free account: Chirp 3: HD & Neural2 (up to 500 chars) and WaveNet/Standard (up to 800 chars). Paid models MiMo-V2.5-TTS (up to 5,000 chars) and BreezeBlue v2 (up to 1,000 chars) require an account and include 100 free signup trial credits.",
            },
          },
          {
            "@type": "Question",
            name: "What can I do with the 100 free signup trial credits?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "Sign up free via email OTP, Google, or GitHub (no credit card required) to unlock cloud Google Cloud TTS (30/day, 0 credits) plus 100 trial credits for Xiaomi MiMo-V2.5-TTS (9 official voices plus custom Voice Design) and BreezeBlue v2 expressive characters supporting inline Audio Tags like (laughs), (whispers), (sighs), and Chinese [笑]/[叹气].",
            },
          },
          {
            "@type": "Question",
            name: "Do I need to manually select an input language? Which languages are supported?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "No manual language dropdown is required. Supertonic 3 runs 31 languages locally in your browser (including Korean, Japanese, English, French, German, Spanish, Portuguese, Italian, Russian, Arabic, Hindi, and Vietnamese), while cloud voices cover 15+ languages including Mandarin, Taiwanese Mandarin, Cantonese, Korean (14 total voices), Japanese (7 total voices), English, and European languages with automatic detection and one-click voice matching.",
            },
          },
          {
            "@type": "Question",
            name: "How long are generated MP3 and WAV files retained?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "Browser-local Supertonic 3 and Kokoro-82M WAV files are generated directly on your device with zero server upload. Cloud MP3 generations for Free accounts are retained for 1 day (24 hours) before automatic cleanup, while Paid users (credit packs or monthly plan) retain cloud history and downloads for 30 days (1 month).",
            },
          },
        ]
      : [
          {
            "@type": "Question",
            name: "哪些模型免费？字数上限、输出格式和登录要求分别是什么？",
            acceptedAnswer: {
              "@type": "Answer",
              text: "浏览器本地离线版完全免登录、0 积分、无服务端次数限制：Supertonic 3（99M ONNX，31 语种，单次最高 3,000 字，44.1 kHz WAV，首次缓存约 398 MB）与 Kokoro-82M（82M ONNX，8 款美/英音，单次最高 3,000 字，24 kHz WAV，首次缓存约 92 MB）。云端免费 Google TTS 同样 0 积分（24 kHz MP3，每日 30 次），需免费注册/登录：Chirp 3: HD 与 Neural2（500 字/次）、WaveNet / Standard（800 字/次）。收费模型小米 MiMo-V2.5-TTS（5,000 字）与 BreezeBlue v2（1,000 字）需登录，新注册赠 100 试用积分。",
            },
          },
          {
            "@type": "Question",
            name: "免费注册赠送的 100 积分可以用于哪些收费模型？",
            acceptedAnswer: {
              "@type": "Answer",
              text: "通过邮箱验证码、Google 或 GitHub 免费注册后，即可解锁云端 Google Cloud TTS（0 积分，每日 30 次），并自动获得 100 限定体验积分（无需绑卡）试用小米 MiMo-V2.5-TTS（9 个官方音色 + 文字捏声 Voice Design）及 BreezeBlue v2 情感音频标签（支持 [笑]、[叹气]、(laughs)、(whispers) 等）。",
            },
          },
          {
            "@type": "Question",
            name: "合成语音时需要手动选择语言吗？支持哪些语种？",
            acceptedAnswer: {
              "@type": "Answer",
              text: "不需要单独下拉选择语言。浏览器本地 Supertonic 3 单个模型支持 31 种语言（韩语、日语、英语、法/德/西/葡/意/俄/阿/印/越等）；云端音色覆盖普通话、台湾国语、粤语、美/英/澳式英语、韩语（合计 14 款免费音色）、日语（合计 7 款免费音色）及欧语等 15+ 语种，支持自动识语种与一键切换匹配声线。",
            },
          },
          {
            "@type": "Question",
            name: "生成的 MP3 / WAV 音频会上传或保留多久？",
            acceptedAnswer: {
              "@type": "Answer",
              text: "浏览器本地 Supertonic 3 与 Kokoro-82M 生成的 WAV 音频完全在本机推理，不上传服务器。云端免费账号生成的 MP3 保留 1 天（24 小时）后自动清理；付费用户（月度会员或已购积分包）保留 30 天（1 个月），可在历史记录页随时回放与下载。",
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
