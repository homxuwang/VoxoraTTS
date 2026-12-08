import type { Locale } from "@/lib/i18n";
import type { VoiceOption } from "@/lib/tts/types";
import { PUBLIC_STATIC_VOICES } from "@/lib/tts/voices";

export interface BilingualText {
  zh: string;
  en: string;
}

export interface SeoFaqItem {
  q: BilingualText;
  a: BilingualText;
}

export interface SpecTable {
  headers: { zh: string[]; en: string[] };
  rows: Array<{ zh: string[]; en: string[] }>;
}

export interface VoiceLanguagePageConfig {
  slug: string;
  title: BilingualText;
  seoTitle: BilingualText;
  seoDescription: BilingualText;
  eyebrow: BilingualText;
  answerSummary: BilingualText;
  highlights: Array<{ zh: string; en: string }>;
  faqs: SeoFaqItem[];
  defaultStudioVoiceId: string;
  matchVoice: (voice: VoiceOption) => boolean;
}

export interface ModelPageConfig {
  slug: string;
  badge: BilingualText;
  title: BilingualText;
  seoTitle: BilingualText;
  seoDescription: BilingualText;
  answerSummary: BilingualText;
  pricingTier: "free" | "paid";
  maxChars: number;
  studioTab: "free" | "mimo" | "breeze";
  defaultStudioVoiceId: string;
  specs: Array<{ label: BilingualText; value: BilingualText }>;
  comparisonTable: SpecTable;
  useCases: Array<{ title: BilingualText; desc: BilingualText }>;
  faqs: SeoFaqItem[];
  matchVoice: (voice: VoiceOption) => boolean;
}

export interface AlternativePageConfig {
  slug: string;
  competitorName: string;
  title: BilingualText;
  seoTitle: BilingualText;
  seoDescription: BilingualText;
  answerSummary: BilingualText;
  comparisonTable: SpecTable;
  reasons: Array<{ title: BilingualText; desc: BilingualText }>;
  migrationSteps: Array<{ zh: string; en: string }>;
  faqs: SeoFaqItem[];
  recommendedVoiceIds: string[];
}

export const VOICE_LANGUAGE_PAGES: VoiceLanguagePageConfig[] = [
  {
    slug: "chinese-tts",
    eyebrow: { zh: "CHINESE MANDARIN AI TTS", en: "CHINESE MANDARIN AI TTS" },
    title: {
      zh: "免费中文普通话 AI 配音与文字转语音（MP3）",
      en: "Free Chinese (Mandarin) AI Text-to-Speech & Voice Generator",
    },
    seoTitle: {
      zh: "免费中文 AI 配音 — Google Chirp 3: HD & 小米 MiMo-V2.5 普通话语音合成",
      en: "Free Chinese (Mandarin) AI Text to Speech — Chirp 3 HD & MiMo-V2.5",
    },
    seoDescription: {
      zh: "在线免费中文普通话文字转语音：包含 Google Cloud Chirp 3: HD、Neural2、WaveNet、开源 Kokoro 及小米 MiMo-V2.5-TTS 与 BreezeBlue v2，支持中英混读与即时 MP3 下载。",
      en: "Generate lifelike Chinese Mandarin speech online for free with Google Chirp 3: HD, Neural2, WaveNet, Kokoro TTS, plus expressive Xiaomi MiMo-V2.5-TTS and BreezeBlue v2.",
    },
    answerSummary: {
      zh: "VoxoraTTS 提供 30+ 中文普通话 AI 音色：免费版可直接 0 积分使用 Google Chirp 3: HD、Neural2、WaveNet 与开源 Kokoro TTS（最高 800 字/次）；收费版接入小米 MiMo-V2.5-TTS（含文字捏声）与 BreezeBlue v2（支持 [笑]、[叹气] 等中文情感标签），原生支持中英混读与一键下载 MP3。",
      en: "VoxoraTTS offers 30+ Mandarin Chinese AI voices: use Google Chirp 3: HD, Neural2, WaveNet, and Open-Source Kokoro TTS completely free (0 credits, up to 800 chars/req), or switch to Xiaomi MiMo-V2.5-TTS (Voice Design) and BreezeBlue v2 (inline Audio Tags) for native Chinese-English mixed scripts and studio acting.",
    },
    highlights: [
      {
        zh: "免费高清：Google Chirp 3: HD 普通话 6 大声线（Aoede、Kore、Leda、Charon、Puck、Orus），0 积分直出。",
        en: "Free HD Mandarin: 6 Google Chirp 3: HD Mandarin personas (Aoede, Kore, Leda, Charon, Puck, Orus) at 0 credits.",
      },
      {
        zh: "长文朗读：免费海量版支持单次 800 字，适合文章、电子书与学习资料配音。",
        en: "Long-text reading: Free Massive tier supports up to 800 characters/request via WaveNet, Standard & Kokoro.",
      },
      {
        zh: "专业情感：小米 MiMo-V2.5-TTS（冰糖、茉莉、苏打、白桦等）与 BreezeBlue v2 原生支持中英混读与情绪指令。",
        en: "Expressive acting: Xiaomi MiMo-V2.5-TTS and BreezeBlue v2 handle mixed Mandarin-English scripts and vocal tags natively.",
      },
    ],
    defaultStudioVoiceId: "cmn-CN-Chirp3-HD-Aoede",
    matchVoice: (v) =>
      v.languageCode === "cmn-CN" ||
      v.languageCode === "zh-CN",
    faqs: [
      {
        q: {
          zh: "中文 AI 配音支持中英混排脚本吗？",
          en: "Do these Chinese TTS voices handle Chinese-English mixed scripts?",
        },
        a: {
          zh: "支持。Google Chirp 3: HD 可自然处理常见英文产品名与术语；小米 MiMo-V2.5-TTS 与 BreezeBlue v2 更是原生针对中英混读优化，切换毫无割裂感。",
          en: "Yes. Google Chirp 3: HD pronounces common English terms smoothly, and Xiaomi MiMo-V2.5-TTS and BreezeBlue v2 are natively trained for seamless Mandarin-English code-switching.",
        },
      },
      {
        q: {
          zh: "免费中文配音需要注册或付费吗？",
          en: "Do I need to pay to use Chinese Mandarin voices?",
        },
        a: {
          zh: "不需要。免费基础版（Chirp 3: HD / Neural2，500 字/次）与免费海量版（WaveNet / Standard / Kokoro，800 字/次）均消耗 0 积分；免费注册还可额外领取 100 试用积分体验 MiMo-V2.5 与 BreezeBlue v2。",
          en: "No. Free Basic (500 chars/req) and Free Massive (800 chars/req) cost 0 credits. Free signup also includes 100 trial credits (no credit card required) for MiMo-V2.5 and BreezeBlue v2.",
        },
      },
    ],
  },
  {
    slug: "cantonese-tts",
    eyebrow: { zh: "CANTONESE AI VOICE", en: "CANTONESE AI VOICE" },
    title: {
      zh: "免费粤语（广东话）AI 文字转语音与配音",
      en: "Free Cantonese (Hong Kong) AI Text-to-Speech Online",
    },
    seoTitle: {
      zh: "免费粤语 AI 配音（yue-HK）— 在线广东话文字转语音 MP3",
      en: "Free Cantonese Text to Speech (yue-HK) — Online AI Voice MP3",
    },
    seoDescription: {
      zh: "免费在线粤语（香港广东话 yue-HK）AI 语音合成，支持标准男女声自然朗读，0 积分即点即下 MP3，适合港风短视频、教学与客服配音。",
      en: "Free online Cantonese (yue-HK) text-to-speech with natural male and female voices. 0 credits required with instant MP3 download.",
    },
    answerSummary: {
      zh: "VoxoraTTS 免费提供标准香港粤语（yue-HK）男女双音色，支持最高 800 字/次免费合成与 MP3 即时下载，输入粤语书面或口语文本即可自动识别语种并推荐切换。",
      en: "VoxoraTTS provides free Hong Kong Cantonese (yue-HK) male and female voices up to 800 characters per request with instant MP3 download and automatic Cantonese script detection.",
    },
    highlights: [
      {
        zh: "支持标准香港粤语（yue-HK）女声与男声，发音地道清晰。",
        en: "Authentic Hong Kong Cantonese (yue-HK) female and male voices.",
      },
      {
        zh: "属于免费海量通道（0 积分），单次最高可转 800 字。",
        en: "Included in Free Massive (0 credits), up to 800 characters per synthesis.",
      },
      {
        zh: "可配合小米 MiMo-V2.5-VoiceDesign 通过文字指令定制带粤语口音的个性化角色音色。",
        en: "Pair with MiMo-V2.5 Voice Design to prompt custom Cantonese-accented personas.",
      },
    ],
    defaultStudioVoiceId: "yue-HK-Standard-A",
    matchVoice: (v) => v.languageCode === "yue-HK" || v.id === "mimo_voicedesign",
    faqs: [
      {
        q: {
          zh: "粤语配音支持哪些口语词汇和标点停顿？",
          en: "Does Cantonese TTS handle spoken Cantonese phrasing?",
        },
        a: {
          zh: "支持常见粤语书面语及地道口语用词（如“嘅、啲、咁、唔系”），合理使用逗号与句号可获得更自然的节奏停顿。",
          en: "Yes, yue-HK voices read both formal Hong Kong Chinese and colloquial Cantonese expressions cleanly with natural punctuation phrasing.",
        },
      },
    ],
  },
  {
    slug: "taiwanese-mandarin-tts",
    eyebrow: { zh: "TAIWANESE MANDARIN TTS", en: "TAIWANESE MANDARIN TTS" },
    title: {
      zh: "免费台湾国语（繁中）AI 配音与语音合成",
      en: "Free Taiwanese Mandarin (cmn-TW) AI Text-to-Speech",
    },
    seoTitle: {
      zh: "免费台湾国语 AI 配音（cmn-TW）— 在线繁中文字转语音",
      en: "Free Taiwanese Mandarin Text to Speech (cmn-TW) — Online AI TTS",
    },
    seoDescription: {
      zh: "免费在线台湾国语（cmn-TW）AI 语音合成，提供温柔女声与稳重男声 3 款台湾国语音色，0 积分支持单次 800 字 MP3 下载。",
      en: "Generate natural Taiwanese Mandarin (cmn-TW) speech online for free with 3 Google Standard voices. Up to 800 characters per request and instant MP3 download.",
    },
    answerSummary: {
      zh: "VoxoraTTS 提供 3 款免费台湾国语（cmn-TW）男女音色（Google Standard），语调清晰自然、贴近台湾日常播报与短视频风格，0 积分且单次支持 800 字合成。",
      en: "VoxoraTTS includes 3 free Taiwanese Mandarin (cmn-TW) Google Standard voices (female and male) at 0 credits and up to 800 characters per request.",
    },
    highlights: [
      {
        zh: "覆盖台湾国语常见女声与男声（cmn-TW-Standard-A/B/C），发音地道清晰。",
        en: "Natural Taiwanese Mandarin female and male voices (cmn-TW-Standard-A/B/C).",
      },
      {
        zh: "0 积分免费海量通道，单次最高 800 字，支持繁体中文与简体中文输入。",
        en: "0-credit Free Massive tier (up to 800 chars/req) accepting both Traditional and Simplified Chinese text.",
      },
    ],
    defaultStudioVoiceId: "cmn-TW-Standard-A",
    matchVoice: (v) => v.languageCode === "cmn-TW",
    faqs: [
      {
        q: {
          zh: "台湾国语音色可以输入简体中文吗？",
          en: "Can Taiwanese Mandarin voices read both Traditional and Simplified Chinese?",
        },
        a: {
          zh: "可以，cmn-TW 音色对繁体中文和简体中文均能准确朗读并保持台湾国语的发音习惯。",
          en: "Yes. Both Traditional Chinese and Simplified Chinese inputs are pronounced in authentic Taiwanese Mandarin.",
        },
      },
    ],
  },
  {
    slug: "english-tts",
    eyebrow: { zh: "ENGLISH AI VOICE STUDIO", en: "ENGLISH AI VOICE STUDIO" },
    title: {
      zh: "免费英语 AI 配音（美式 / 英式 / 澳式）文字转语音",
      en: "Free English AI Text-to-Speech (US, UK & Australian Voices)",
    },
    seoTitle: {
      zh: "免费英语 AI 配音 — 美音/英音/澳音 Chirp 3: HD & Kokoro 在线 TTS",
      en: "Free English AI Text to Speech — US, UK & AU Chirp 3 HD & Kokoro Voices",
    },
    seoDescription: {
      zh: "34 款免费与专业英语 AI 音色（美式 en-US、英式 en-GB、澳式 en-AU），支持 Google Chirp 3: HD、Neural2、Kokoro-82M、BreezeBlue v2 情感标签与小米 MiMo-V2.5。",
      en: "34 free & expressive English AI voices across American (en-US), British (en-GB), and Australian (en-AU) accents powered by Google Chirp 3: HD, Neural2, Kokoro-82M, MiMo-V2.5 & BreezeBlue v2.",
    },
    answerSummary: {
      zh: "VoxoraTTS 内置 34 款英语音色，覆盖美式（en-US）、英式（en-GB）与澳式（en-AU）口音：免费版可用 Google Chirp 3: HD、Neural2 与开源 Kokoro-82M；收费版 BreezeBlue v2 原生支持 (laughs)、(whispers)、(sighs) 等英文电影级音频标签。",
      en: "VoxoraTTS provides 34 English AI voices spanning US (en-US), UK (en-GB), and Australian (en-AU) accents. Use Google Chirp 3: HD, Neural2, and Open-Source Kokoro-82M for free, or direct lifelike acting with BreezeBlue v2 inline Audio Tags like (laughs) and (whispers).",
    },
    highlights: [
      {
        zh: "全口音覆盖：26 款美音、6 款英音、2 款澳音，覆盖播客、YouTube 解说、英语听力与商业宣传。",
        en: "Full accent coverage: 26 US, 6 UK, and 2 Australian voices for YouTube, podcasts, courses, and ads.",
      },
      {
        zh: "免费开源 Kokoro-82M 美式声线（Heart、Bella、Adam），0 积分 800 字/次。",
        en: "Free Open-Source Kokoro-82M US English voices (Heart, Bella, Adam) at 0 credits.",
      },
      {
        zh: "BreezeBlue v2 支持行内情感标签 (laughs)、(chuckles)、(whispers)、(sighs)、(pause)。",
        en: "BreezeBlue v2 supports inline vocal acting tags: (laughs), (chuckles), (whispers), (sighs), (pause).",
      },
    ],
    defaultStudioVoiceId: "en-US-Chirp3-HD-Aoede",
    matchVoice: (v) => v.languageGroup === "en",
    faqs: [
      {
        q: {
          zh: "Which free English voice sounds most natural for YouTube videos?",
          en: "Which free English voice sounds most natural for YouTube videos?",
        },
        a: {
          zh: "推荐 Google Chirp 3: HD（Aoede、Kore、Puck、Charon）用于自然对话和频道口播；若单段超过 500 字符，可选 Kokoro-82M（Heart、Bella、Adam，最高 800 字符/次）。",
          en: "Google Chirp 3: HD (Aoede, Kore, Puck, Charon) delivers the most natural conversational cadence for YouTube narration. For longer passages up to 800 characters, Kokoro-82M (Heart, Bella, Adam) is fast and 100% free.",
        },
      },
    ],
  },
  {
    slug: "japanese-tts",
    eyebrow: { zh: "JAPANESE AI VOICE", en: "JAPANESE AI VOICE" },
    title: {
      zh: "免费日语 AI 配音与文字转语音（ja-JP）",
      en: "Free Japanese AI Text-to-Speech (ja-JP) Online",
    },
    seoTitle: {
      zh: "免费日语 AI 配音 — Google Chirp 3: HD & Neural2 在线日语语音合成",
      en: "Free Japanese Text to Speech (ja-JP) — Chirp 3 HD & Neural2 Voices",
    },
    seoDescription: {
      zh: "免费在线日语（ja-JP）AI 文字转语音，提供 Google Chirp 3: HD、Neural2 东京标准音色与 BreezeBlue v2 日语情感角色，0 积分支持 MP3 即时下载。",
      en: "Free Japanese (ja-JP) AI text-to-speech powered by Google Chirp 3: HD and Neural2 Tokyo voices, plus expressive BreezeBlue v2 Japanese acting.",
    },
    answerSummary: {
      zh: "VoxoraTTS 提供 5 款东京标准日语（ja-JP）音色，涵盖免费超自然 Google Chirp 3: HD（Aoede）、Neural2 男女声，以及支持情感标签的 BreezeBlue v2 日语角色音色，自动识别日文并一键下载 MP3。",
      en: "VoxoraTTS offers 5 Tokyo Japanese (ja-JP) voices including free Google Chirp 3: HD (Aoede) and Neural2 male/female voices plus an expressive BreezeBlue v2 character, with automatic Japanese detection and instant MP3 download.",
    },
    highlights: [
      {
        zh: "包含免费超自然 Google Chirp 3: HD 日语女声，适合动漫解说、日语学习与出海视频。",
        en: "Includes free lifelike Google Chirp 3: HD Japanese female voice plus Neural2 narrators.",
      },
      {
        zh: "输入日文假名或汉字自动识别并推荐一键切换匹配音色。",
        en: "Automatically detects Japanese Kana/Kanji input and suggests a one-click voice switch.",
      },
    ],
    defaultStudioVoiceId: "ja-JP-Chirp3-HD-Aoede",
    matchVoice: (v) => v.languageGroup === "ja",
    faqs: [
      {
        q: {
          zh: "日语配音支持调节语速用于日语听力练习吗？",
          en: "Can I adjust speaking speed for Japanese listening practice?",
        },
        a: {
          zh: "支持。Google Neural2 日语音色可在工作台自由调节 0.5x – 2.0x 语速。",
          en: "Yes. Google Neural2 Japanese voices support 0.5x–2.0x speaking rate control inside the studio.",
        },
      },
    ],
  },
  {
    slug: "korean-tts",
    eyebrow: { zh: "KOREAN AI VOICE", en: "KOREAN AI VOICE" },
    title: {
      zh: "免费韩语 AI 配音与文字转语音（ko-KR）",
      en: "Free Korean AI Text-to-Speech (ko-KR) Online",
    },
    seoTitle: {
      zh: "免费韩语 AI 配音 — Google Chirp 3: HD & Neural2 在线韩语语音合成",
      en: "Free Korean Text to Speech (ko-KR) — Chirp 3 HD & Neural2 Voices",
    },
    seoDescription: {
      zh: "免费在线韩语（首尔 ko-KR）文字转语音，提供 Google Chirp 3: HD 与 Neural2 自然男女声及 BreezeBlue v2 韩语角色，一键下载 MP3。",
      en: "Convert Korean text to natural Seoul speech online for free using Google Chirp 3: HD and Neural2 voices, plus expressive BreezeBlue v2 Korean acting.",
    },
    answerSummary: {
      zh: "VoxoraTTS 提供 4 款首尔标准韩语（ko-KR）AI 音色，覆盖免费 Google Chirp 3: HD（Kore）、Neural2 男女声线以及收费 BreezeBlue v2 韩语角色，在线生成高质量 MP3。",
      en: "VoxoraTTS includes 4 Seoul Korean (ko-KR) AI voices across free Google Chirp 3: HD (Kore) and Neural2 male/female voices plus a BreezeBlue v2 expressive character.",
    },
    highlights: [
      {
        zh: "首尔标准发音（ko-KR），涵盖 Chirp 3: HD 自然女声与 Neural2 男女声。",
        en: "Natural Seoul Korean (ko-KR) pronunciation across Chirp 3: HD and Neural2.",
      },
      {
        zh: "自动识别韩文（Hangul）输入，一键切换韩语音色。",
        en: "Auto-detects Hangul scripts with one-click voice matching.",
      },
    ],
    defaultStudioVoiceId: "ko-KR-Chirp3-HD-Kore",
    matchVoice: (v) => v.languageGroup === "ko",
    faqs: [
      {
        q: {
          zh: "韩语 AI 配音免费吗？单次能转多少字？",
          en: "Are the Korean AI voices free to use?",
        },
        a: {
          zh: "Google Chirp 3: HD 与 Neural2 韩语音色完全免费（0 积分），单次最高 500 字，可即时播放与下载 MP3。",
          en: "Google Chirp 3: HD and Neural2 Korean voices are 0 credits with up to 500 characters per request and instant MP3 download.",
        },
      },
    ],
  },
  {
    slug: "european-tts",
    eyebrow: { zh: "FRENCH · GERMAN · SPANISH TTS", en: "FRENCH · GERMAN · SPANISH TTS" },
    title: {
      zh: "免费法语 / 德语 / 西班牙语 AI 配音与语音合成",
      en: "Free French, German & Spanish AI Text-to-Speech Online",
    },
    seoTitle: {
      zh: "免费法语、德语、西班牙语 AI 配音 — Google Neural2 多语种文字转语音",
      en: "Free French, German & Spanish Text to Speech — Google Neural2 Voices",
    },
    seoDescription: {
      zh: "免费在线法语（fr-FR）、德语（de-DE）、西班牙语（es-ES）AI 语音合成，提供 6 款 Google Neural2 高清男女音色，0 积分导出 MP3。",
      en: "Free online French (fr-FR), German (de-DE), and Spanish (es-ES) text-to-speech powered by 6 Google Neural2 HD male and female voices with instant MP3 downloads.",
    },
    answerSummary: {
      zh: "VoxoraTTS 免费提供法语（fr-FR）、德语（de-DE）和西班牙语（es-ES）共 6 款 Google Neural2 男女高清音色，0 积分支持语速调节，满足出海营销、多语种课程与外语听力配音需求。",
      en: "VoxoraTTS provides 6 free HD European Google Neural2 voices (male & female) across French (fr-FR), German (de-DE), and Spanish (es-ES) at 0 credits with speed control for localization and learning.",
    },
    highlights: [
      {
        zh: "同时覆盖法语（fr-FR）、德语（de-DE）、西班牙语（es-ES）三大欧洲高频语种。",
        en: "Covers French (fr-FR), German (de-DE), and Spanish (es-ES) in one studio.",
      },
      {
        zh: "每个语种均配备男女双声线 Google Neural2 音色，0 积分免费使用并支持 0.5x–2.0x 语速调节。",
        en: "Each language includes male and female Google Neural2 voices at 0 credits with 0.5x–2.0x speed tuning.",
      },
    ],
    defaultStudioVoiceId: "fr-FR-Neural2-F",
    matchVoice: (v) => v.languageGroup === "eu",
    faqs: [
      {
        q: {
          zh: "跨境电商或出海视频可以用这些欧语音色免费配音吗？",
          en: "Can I use these European voices for international videos and localization?",
        },
        a: {
          zh: "可以，法德西三语均开放免费基础通道（0 积分，500 字符/次），支持直接下载 MP3 并用于视频剪辑。",
          en: "Yes, all French, German, and Spanish voices are available on the Free Basic tier (0 credits, 500 chars/req) with instant MP3 downloads.",
        },
      },
    ],
  },
];

export const MODEL_LANDING_PAGES: ModelPageConfig[] = [
  {
    slug: "google-chirp-3-hd",
    badge: { zh: "免费基础版 · 0 积分", en: "Free Basic · 0 Credits" },
    title: {
      zh: "Google Cloud Chirp 3: HD 免费在线试用与语音合成",
      en: "Try Google Cloud Chirp 3: HD TTS Online for Free",
    },
    seoTitle: {
      zh: "Google Chirp 3: HD 免费在线配音 — 12 款中英日韩超自然高清音色",
      en: "Google Cloud Chirp 3: HD Free Online TTS — 12 Lifelike Voices",
    },
    seoDescription: {
      zh: "无需配置 Google Cloud API Key，在 VoxoraTTS 免费在线体验 Google Chirp 3: HD 超自然语音合成：支持中文、英语、日语、韩语 12 款高清声线，0 积分下载 MP3。",
      en: "Use Google Cloud Chirp 3: HD online for free without GCP billing or API keys. 12 lifelike voices across Mandarin Chinese, US English, Japanese, and Korean.",
    },
    answerSummary: {
      zh: "Google Chirp 3: HD 是 Google Cloud 最新一代对话级高清语音模型，具有极高的自然呼吸感与语调起伏。在 VoxoraTTS 上，你无需绑定 GCP 信用卡或写代码，即可 0 积分免费使用全部 12 款中/英/日/韩 Chirp 3: HD 声线（单次最高 500 字），并支持跨语种同名声线自动切换。",
      en: "Google Cloud Chirp 3: HD is Google's latest conversational HD speech model with realistic breath and prosody. On VoxoraTTS, you can use 12 Chirp 3: HD voices across Mandarin Chinese, US English, Japanese, and Korean completely free (0 credits, up to 500 chars/req) with no GCP account or credit card required.",
    },
    pricingTier: "free",
    maxChars: 500,
    studioTab: "free",
    defaultStudioVoiceId: "cmn-CN-Chirp3-HD-Aoede",
    specs: [
      { label: { zh: "使用费用", en: "Cost" }, value: { zh: "0 积分（永久免费）", en: "0 Credits (Free Forever)" } },
      { label: { zh: "单次字数上限", en: "Max Length" }, value: { zh: "500 字符 / 次", en: "500 chars / request" } },
      { label: { zh: "覆盖语种", en: "Languages" }, value: { zh: "中文 / 英语 / 日语 / 韩语（12 声线）", en: "ZH, EN, JA, KO (12 Voices)" } },
      { label: { zh: "核心优势", en: "Best For" }, value: { zh: "真人对话感、口播与播客", en: "Conversational narration & podcasts" } },
    ],
    comparisonTable: {
      headers: {
        zh: ["维度", "Google Chirp 3: HD", "Google Neural2", "Google WaveNet / Kokoro"],
        en: ["Dimension", "Google Chirp 3: HD", "Google Neural2", "Google WaveNet / Kokoro"],
      },
      rows: [
        {
          zh: ["VoxoraTTS 费用", "0 积分（免费基础版）", "0 积分（免费基础版）", "0 积分（免费海量版）"],
          en: ["VoxoraTTS Cost", "0 Credits (Free Basic)", "0 Credits (Free Basic)", "0 Credits (Free Massive)"],
        },
        {
          zh: ["单次字符上限", "500 字", "500 字", "800 字"],
          en: ["Max Chars / Req", "500 chars", "500 chars", "800 chars"],
        },
        {
          zh: ["自然度与呼吸感", "极高（新一代对话级）", "高（标准播报/教程）", "中高（长文本高性价比）"],
          en: ["Naturalness", "Highest (Conversational)", "High (Clean narration)", "Good (Long-form reading)"],
        },
        {
          zh: ["语速调节", "模型自适应自然节奏", "支持 0.5x – 2.0x", "支持 0.5x – 2.0x"],
          en: ["Speed Control", "Adaptive natural cadence", "0.5x – 2.0x adjustable", "0.5x – 2.0x adjustable"],
        },
      ],
    },
    useCases: [
      {
        title: { zh: "短视频与 YouTube 口播", en: "Short-Form & YouTube Narration" },
        desc: {
          zh: "Aoede、Kore、Puck 等声线自带真实停顿与口语重音，告别传统“机械朗读腔”。",
          en: "Personas like Aoede, Kore, and Puck deliver natural phrasing and cadence without robotic stiffness.",
        },
      },
      {
        title: { zh: "跨语种同名声线一致体验", en: "Cross-Language Brand Consistency" },
        desc: {
          zh: "同一声线名（如 Aoede、Kore、Charon、Puck）横跨中/英/日/韩，自动识语种一键切换同风格声音。",
          en: "Matching personas (Aoede, Kore, Charon, Puck) span Chinese, English, Japanese, and Korean with one-click language matching.",
        },
      },
    ],
    matchVoice: (v) => v.engine === "Google Chirp 3: HD",
    faqs: [
      {
        q: {
          zh: "为什么在 VoxoraTTS 用 Google Chirp 3: HD 不需要 GCP 账号？",
          en: "Do I need a Google Cloud billing account to use Chirp 3: HD here?",
        },
        a: {
          zh: "不需要。VoxoraTTS 已在后端完成官方接入与配额池调度，打开网页输入文案即可免费体验并下载 MP3。",
          en: "No. VoxoraTTS manages the Google Cloud integration and free quota pool for you—just type your script and download MP3 instantly.",
        },
      },
      {
        q: {
          zh: "Chirp 3: HD 和 Neural2 怎么选？",
          en: "When should I pick Chirp 3: HD vs. Neural2?",
        },
        a: {
          zh: "追求极致的真人对话感和呼吸感选 Chirp 3: HD；如果你需要精准调节 0.5x–2.0x 语速或需要英式/澳式/法德西语种，可选 Neural2。",
          en: "Pick Chirp 3: HD for the most lifelike conversational delivery; pick Neural2 when you need manual 0.5x–2.0x speed tuning or UK/AU/European languages.",
        },
      },
    ],
  },
  {
    slug: "xiaomi-mimo-v2-5-tts",
    badge: { zh: "收费模型 · 注册赠 100 积分试用", en: "Paid Model · 100 Free Signup Credits" },
    title: {
      zh: "小米 MiMo-V2.5-TTS 在线试用与「文字捏声」Voice Design",
      en: "Xiaomi MiMo-V2.5-TTS Online Studio & Voice Design",
    },
    seoTitle: {
      zh: "小米 MiMo-V2.5-TTS 在线体验 — 9 大官方音色 + 文字捏声 Voice Design",
      en: "Xiaomi MiMo-V2.5-TTS Online — 9 Official Voices & Voice Design",
    },
    seoDescription: {
      zh: "在线体验小米 MiMo-V2.5-TTS 语音合成模型：内置冰糖、茉莉、苏打、白桦、Mia、Chloe 等 9 个官方音色，支持「文字捏声」Voice Design 与中英混读，免费注册即送 100 试用积分。",
      en: "Try Xiaomi MiMo-V2.5-TTS online with 9 official Chinese/English voices plus natural-language Voice Design (mimo-v2.5-tts-voicedesign). Sign up free for 100 trial credits.",
    },
    answerSummary: {
      zh: "小米 MiMo-V2.5-TTS 是中英双语表现力极强的新一代大模型 TTS，不仅提供 9 个精心调校的官方中英音色（mimo_default、冰糖、茉莉、苏打、白桦、Mia、Chloe、Milo、Dean），更支持 mimo-v2.5-tts-voicedesign「文字捏声」——用一句话描述年龄、性格、口音与情绪即可凭空创造专属声音。在 VoxoraTTS 免费注册即送 100 积分，无需绑卡即可立即实测。",
      en: "Xiaomi MiMo-V2.5-TTS is a next-gen bilingual Chinese/English TTS model featuring 9 official voices plus mimo-v2.5-tts-voicedesign (Voice Design)—letting you invent a custom voice from a plain-text persona description. Free registration on VoxoraTTS includes 100 trial credits with no credit card required.",
    },
    pricingTier: "paid",
    maxChars: 5000,
    studioTab: "mimo",
    defaultStudioVoiceId: "mimo_default",
    specs: [
      { label: { zh: "免费试用", en: "Free Trial" }, value: { zh: "注册即赠 100 积分（免绑卡）", en: "100 Free Signup Credits" } },
      { label: { zh: "单次字数上限", en: "Max Length" }, value: { zh: "5,000 字符 / 次", en: "5,000 chars / request" } },
      { label: { zh: "官方音色", en: "Official Voices" }, value: { zh: "9 官方音色 + 文字捏声", en: "9 Official + Voice Design" } },
      { label: { zh: "计费规则", en: "Billing" }, value: { zh: "中文 2 单位 / 英文 1 单位，10 单位 = 1 积分", en: "CJK=2 units, Latin=1 unit, ceil(units/10)" } },
    ],
    comparisonTable: {
      headers: {
        zh: ["能力项", "MiMo-V2.5-TTS 官方音色", "MiMo-V2.5-VoiceDesign（文字捏声）"],
        en: ["Feature", "MiMo-V2.5-TTS Official Voices", "MiMo-V2.5-VoiceDesign"],
      },
      rows: [
        {
          zh: ["可选角色", "默认、冰糖、茉莉、苏打、白桦、Mia、Chloe、Milo、Dean", "任意自然语言描述自定义人设"],
          en: ["Personas", "mimo_default, BingTang, MoLi, SuDa, BaiHua, Mia, Chloe, Milo, Dean", "Unlimited custom personas via text prompt"],
        },
        {
          zh: ["风格指令控制", "支持自然语言情绪/节奏指令", "必填人设描述（年龄、音色、口音、情绪）"],
          en: ["Style Instructions", "Optional tone & pacing direction", "Persona prompt defines voice identity"],
        },
        {
          zh: ["中英混读", "原生无缝混读", "原生无缝混读"],
          en: ["CN-EN Mixing", "Native seamless code-switching", "Native seamless code-switching"],
        },
        {
          zh: ["单次最大长度", "5,000 字符", "5,000 字符"],
          en: ["Max Characters", "5,000 chars", "5,000 chars"],
        },
      ],
    },
    useCases: [
      {
        title: { zh: "有声小说与角色演绎", en: "Audiobooks & Character Voices" },
        desc: {
          zh: "用「文字捏声」为反派、老管家、元气少女等不同角色定制专属声音，成本远低于传统配音。",
          en: "Design distinct voices for narrators and characters in seconds with Voice Design prompts.",
        },
      },
      {
        title: { zh: "双语科技/财经口播", en: "Bilingual Tech & Finance Explainers" },
        desc: {
          zh: "原生中英混读能力让包含大量英文品牌词与缩写的中文脚本听起来极其流畅自然。",
          en: "Reads Chinese scripts packed with English technical terms and product names effortlessly.",
        },
      },
    ],
    matchVoice: (v) => v.provider === "mimo",
    faqs: [
      {
        q: {
          zh: "注册赠送的 100 积分大概可以用小米 MiMo-V2.5 生成多少字？",
          en: "How many characters can 100 free trial credits synthesize with MiMo-V2.5?",
        },
        a: {
          zh: "按加权计费规则（汉字 2 单位、英文 1 单位，每 10 单位 1 积分），100 积分约可合成 500 个汉字或 1,000 个英文字符，且重复文案命中缓存消耗 0 积分。",
          en: "With weighted billing (CJK = 2 units, Latin = 1 unit, 10 units = 1 credit), 100 trial credits cover roughly 500 Chinese characters or 1,000 English characters—plus 0 credits on cache hits.",
        },
      },
      {
        q: {
          zh: "「文字捏声」Voice Design 怎么写提示词效果最好？",
          en: "How should I write Voice Design prompts for best results?",
        },
        a: {
          zh: "建议包含 3 个维度：年龄性别 + 音色质感 + 情绪节奏，例如「25岁温暖知性女声，略带磁性，语速舒缓适合深夜电台」。",
          en: "Include age/gender, vocal texture, and emotion/pacing—for example: 'Warm 28-year-old female podcast host, relaxed cadence, crisp diction.'",
        },
      },
    ],
  },
  {
    slug: "breeze-blue-v2",
    badge: { zh: "电影级情感 · Audio Tags", en: "Expressive Acting · Audio Tags" },
    title: {
      zh: "BreezeBlue v2 情感语音合成与 Audio Tags 在线体验",
      en: "BreezeBlue v2 Expressive AI TTS with Inline Audio Tags",
    },
    seoTitle: {
      zh: "BreezeBlue v2 在线配音 — (laughs)/(whispers)/[笑]/[叹气] 情感音频标签",
      en: "BreezeBlue v2 Online TTS — Direct Laughter, Whispers & Sighs with Audio Tags",
    },
    seoDescription: {
      zh: "在线体验 BreezeBlue v2 电影级角色语音合成：内置 16 个中英日韩表现力角色音色，支持英文 (laughs)/(whispers)/(sighs) 与中文 [笑]/[叹气] 行内情感标签，注册送 100 试用积分。",
      en: "Direct studio-grade acting with BreezeBlue v2 on VoxoraTTS: 16 expressive multilingual characters supporting inline Audio Tags like (laughs), (whispers), (sighs) and Chinese [笑]/[叹气].",
    },
    answerSummary: {
      zh: "BreezeBlue v2 专为“有戏”的角色配音与有声剧打造，在 VoxoraTTS 中内置 16 个高表现力角色音色（覆盖美/英式英语、中文、日语、韩语），并原生支持行内 Audio Tags——英文使用圆括号 (laughs)、(chuckles)、(sighs)、(gasps)、(whispers)、(pause)，中文使用方括号 [笑]、[轻笑]、[叹气]、[惊呼]，让 AI 在一句台词内自然演出情绪转折。",
      en: "BreezeBlue v2 is built for expressive storytelling and character acting. VoxoraTTS includes 16 studio characters (English, Chinese, Japanese, Korean) supporting inline Audio Tags—English parentheses like (laughs), (whispers), (sighs), (pause) and Chinese brackets like [笑], [轻笑], [叹气]—plus natural-language style instructions.",
    },
    pricingTier: "paid",
    maxChars: 1000,
    studioTab: "breeze",
    defaultStudioVoiceId: "voc_xeh3w54cqvnp",
    specs: [
      { label: { zh: "免费试用", en: "Free Trial" }, value: { zh: "注册即赠 100 积分", en: "100 Free Signup Credits" } },
      { label: { zh: "单次字数上限", en: "Max Length" }, value: { zh: "1,000 字符 / 次", en: "1,000 chars / request" } },
      { label: { zh: "角色数量", en: "Characters" }, value: { zh: "16 个中/英/日/韩表现力角色", en: "16 Expressive Characters (EN/ZH/JA/KO)" } },
      { label: { zh: "Audio Tags 语法", en: "Audio Tags Syntax" }, value: { zh: "英文 (laughs)/(whispers) · 中文 [笑]/[叹气]", en: "EN: (laughs)/(whispers) · ZH: [笑]/[叹气]" } },
    ],
    comparisonTable: {
      headers: {
        zh: ["标签类型", "英文语法", "中文语法", "适用场景"],
        en: ["Emotion / Cue", "English Syntax", "Chinese Syntax", "Best Used For"],
      },
      rows: [
        {
          zh: ["笑声 / 轻笑", "(laughs) / (chuckles)", "[笑] / [轻笑]", "轻松播客、脱口秀、角色互动"],
          en: ["Laughter", "(laughs) / (chuckles)", "[笑] / [轻笑]", "Podcast banter, comedy, dialogue"],
        },
        {
          zh: ["低语 / 耳语", "(whispers)", "[低语]", "悬疑剧情、ASMR、内心独白"],
          en: ["Whisper", "(whispers)", "[低语]", "Thrillers, ASMR, inner thoughts"],
        },
        {
          zh: ["叹气 / 惊呼", "(sighs) / (gasps)", "[叹气] / [惊呼]", "情绪转折、剧情高潮"],
          en: ["Sigh / Gasp", "(sighs) / (gasps)", "[叹气] / [惊呼]", "Emotional beats & plot twists"],
        },
        {
          zh: ["戏剧停顿", "(pause)", "[停顿]", "悬念留白、重点强调"],
          en: ["Dramatic Pause", "(pause)", "[停顿]", "Suspense & rhetorical emphasis"],
        },
      ],
    },
    useCases: [
      {
        title: { zh: "有声剧、广播剧与游戏配音", en: "Audio Dramas & Indie Game VO" },
        desc: {
          zh: "一行脚本同时包含笑声、叹息、耳语与停顿，无需多段拼接即可输出电影级情绪层次。",
          en: "Combine laughter, sighs, whispers, and beats in a single script without manual audio splicing.",
        },
      },
      {
        title: { zh: "品牌广告与剧情短视频", en: "Story-Driven Ads & Reels" },
        desc: {
          zh: "搭配自然语言导演指令（如“神秘低沉、语速略慢”），快速试出高完播的开场钩子。",
          en: "Pair Audio Tags with natural-language style instructions to craft scroll-stopping video hooks.",
        },
      },
    ],
    matchVoice: (v) => v.provider === "breeze",
    faqs: [
      {
        q: {
          zh: "Audio Tags 会被 AI 直接念出来吗？",
          en: "Will BreezeBlue v2 read Audio Tags aloud by mistake?",
        },
        a: {
          zh: "不会。只要按官方规范书写（英文圆括号如 (laughs)、中文方括号如 [笑]），BreezeBlue v2 会将其表演为真实人声动作；如果切换到不支持标签的免费模型，VoxoraTTS 也会自动清理这些标记。",
          en: "No. Official tokens like (laughs), (whispers), and [笑] are performed as vocal actions rather than spoken literally—and VoxoraTTS automatically strips them if you switch to a model that does not support Audio Tags.",
        },
      },
    ],
  },
  {
    slug: "kokoro-tts",
    badge: { zh: "开源免费 · 800 字长文", en: "Open Source · 800 Chars Free" },
    title: {
      zh: "Kokoro-82M 开源 TTS 免费在线体验（无需部署 GPU）",
      en: "Free Kokoro-82M Open-Source TTS Online (No GPU Required)",
    },
    seoTitle: {
      zh: "Kokoro-82M 免费在线试用 — 开源轻量 TTS 中英语音合成 MP3",
      en: "Try Kokoro-82M Open-Source TTS Online Free — Instant MP3",
    },
    seoDescription: {
      zh: "无需本地部署或购买显卡，在 VoxoraTTS 免费在线使用 Kokoro-82M 开源文字转语音模型：8 款精选中文与美式英语声线，0 积分支持单次 800 字符合成与 MP3 下载。",
      en: "Run Kokoro-82M open-source TTS directly in your browser for free—no Python or GPU setup. 8 curated Mandarin Chinese & US English voices, 0 credits, up to 800 chars/request.",
    },
    answerSummary: {
      zh: "Kokoro-82M 是仅有 8200 万参数却在自然度上媲美大型闭源模型的开源 TTS 明星项目。VoxoraTTS 将 Kokoro 纳入免费海量通道（0 积分，单次最高 800 字），无需配置 Python 环境或 GPU，打开浏览器即可直接用 5 款中文声线（晓晓、晓伊、晓妮、云希、云扬）与 3 款美式英语声线（Heart、Bella、Adam）生成 MP3。",
      en: "Kokoro-82M is a viral 82M-parameter open-source TTS model renowned for rivaling much larger commercial models. VoxoraTTS hosts 8 curated Kokoro voices (5 Mandarin Chinese + 3 US English) in the Free Massive tier (0 credits, up to 800 chars/req) so you can synthesize MP3s in your browser with zero GPU or local setup.",
    },
    pricingTier: "free",
    maxChars: 800,
    studioTab: "free",
    defaultStudioVoiceId: "cmn-CN-Wavenet-A",
    specs: [
      { label: { zh: "使用费用", en: "Cost" }, value: { zh: "0 积分（免费海量版）", en: "0 Credits (Free Massive)" } },
      { label: { zh: "单次字数上限", en: "Max Length" }, value: { zh: "800 字符 / 次", en: "800 chars / request" } },
      { label: { zh: "内置声线", en: "Voices" }, value: { zh: "8 款（5 中文 + 3 美式英语）", en: "8 Voices (5 Mandarin + 3 US English)" } },
      { label: { zh: "技术特点", en: "Architecture" }, value: { zh: "82M 轻量参数、极低延迟、开源权重", en: "82M params, ultra-fast open weights" } },
    ],
    comparisonTable: {
      headers: {
        zh: ["对比项", "本地自建 Kokoro-82M", "在 VoxoraTTS 在线使用 Kokoro"],
        en: ["Aspect", "Self-Hosting Kokoro-82M", "Kokoro on VoxoraTTS"],
      },
      rows: [
        {
          zh: ["环境配置", "需安装 Python / PyTorch / ONNX / 权重下载", "零配置，打开网页即用"],
          en: ["Setup", "Python, PyTorch/ONNX, model downloads", "Zero setup, instant browser studio"],
        },
        {
          zh: ["硬件要求", "建议独立 GPU 或高配 CPU", "任何电脑 / 手机浏览器均可"],
          en: ["Hardware", "GPU or fast CPU recommended", "Any desktop or mobile browser"],
        },
        {
          zh: ["使用成本", "服务器与电费维护成本", "0 积分免费（最高 800 字/次）"],
          en: ["Cost", "Compute & maintenance cost", "0 credits free (up to 800 chars/req)"],
        },
        {
          zh: ["扩展能力", "仅单模型", "随时一键切换 Chirp 3: HD / MiMo-V2.5 / BreezeBlue v2"],
          en: ["Flexibility", "Single model only", "Switch to Chirp 3: HD, MiMo-V2.5 or BreezeBlue v2 anytime"],
        },
      ],
    },
    useCases: [
      {
        title: { zh: "长文、博客与学习笔记朗读", en: "Articles, Blogs & Study Notes" },
        desc: {
          zh: "800 字符高上限 + 0 积分免费额度，特别适合日常中英文文章泛听与课件配音。",
          en: "800-character free limit makes Kokoro ideal for reading long articles, newsletters, and study notes.",
        },
      },
      {
        title: { zh: "开发者选型前快速试听", en: "Fast Voice Evaluation for Developers" },
        desc: {
          zh: "在决定是否本地部署 Kokoro 之前，直接在网页试听中文与美式英语核心声线的真实表现。",
          en: "Audition Kokoro's flagship Mandarin and US English voices in seconds before self-hosting.",
        },
      },
    ],
    matchVoice: (v) => v.provider === "opensource",
    faqs: [
      {
        q: {
          zh: "Kokoro-82M 支持哪些语言？",
          en: "Which languages are available for Kokoro on VoxoraTTS?",
        },
        a: {
          zh: "VoxoraTTS 提供 Kokoro 精选的 8 款热门声线，包含 5 款中文普通话（晓晓、晓伊、晓妮、云希、云扬）与 3 款美式英语（Heart、Bella、Adam）。",
          en: "VoxoraTTS offers 8 curated Kokoro voices covering 5 Mandarin Chinese voices (Xiaoxiao, Xiaoyi, Xiaoni, Yunxi, Yunyang) and 3 US English voices (Heart, Bella, Adam).",
        },
      },
    ],
  },
];

export const ALTERNATIVE_PAGES: AlternativePageConfig[] = [
  {
    slug: "elevenlabs-free-alternative",
    competitorName: "ElevenLabs",
    title: {
      zh: "2026 最佳 ElevenLabs 免费替代方案：VoxoraTTS 深度对比",
      en: "Best Free Alternative to ElevenLabs in 2026: VoxoraTTS Compared",
    },
    seoTitle: {
      zh: "ElevenLabs 免费替代方案对比 — VoxoraTTS 免费 Chirp 3: HD & 小米 MiMo-V2.5",
      en: "Best Free ElevenLabs Alternative (2026) — VoxoraTTS vs ElevenLabs",
    },
    seoDescription: {
      zh: "正在寻找 ElevenLabs 的免费或高性价比替代品？对比 VoxoraTTS 与 ElevenLabs 的免费额度、中文/中英混读质量、一次性积分包（永不过期）与 Audio Tags 情感配音能力。",
      en: "Looking for a free or pay-as-you-go ElevenLabs alternative? Compare VoxoraTTS vs ElevenLabs on free tiers, Chinese/multilingual quality, never-expiring credit packs, and expressive Audio Tags.",
    },
    answerSummary: {
      zh: "如果你需要比 ElevenLabs 门槛更低的免费多语种配音、更地道的中文/中英混读效果，或不想被按月过期订阅绑定，VoxoraTTS 是极佳的替代方案：它永久免费提供 Google Chirp 3: HD、Neural2、WaveNet 与 Kokoro-82M（0 积分），免费注册再送 100 积分体验小米 MiMo-V2.5（文字捏声）与 BreezeBlue v2（情感标签），且一次性积分包 $9 起永不过期。",
      en: "If you want a generous free multilingual TTS workspace, stronger Chinese-English mixed pronunciation, and pay-as-you-go credits that never expire, VoxoraTTS is a top ElevenLabs alternative. It includes $0-forever Google Chirp 3: HD, Neural2, WaveNet & Kokoro TTS, 100 free signup trial credits for Xiaomi MiMo-V2.5 & BreezeBlue v2, and never-expiring $9 credit packs.",
    },
    comparisonTable: {
      headers: {
        zh: ["对比维度", "VoxoraTTS", "ElevenLabs"],
        en: ["Comparison", "VoxoraTTS", "ElevenLabs"],
      },
      rows: [
        {
          zh: ["永久免费模型", "Google Chirp 3: HD / Neural2（500字）+ WaveNet / Kokoro（800字），0 积分", "免费版按月限额，多模型选择较少"],
          en: ["Free Forever Voices", "Google Chirp 3: HD & Neural2 (500 chars) + WaveNet & Kokoro (800 chars) at 0 credits", "Monthly capped free quota"],
        },
        {
          zh: ["中英混读与中文自然度", "小米 MiMo-V2.5-TTS + Chirp 3: HD 原生优化，中英切换自然", "英文表现顶级，部分中文场景偶有海外口音"],
          en: ["Chinese & Bilingual Mixing", "Native Xiaomi MiMo-V2.5 & Chirp 3: HD optimization", "Best-in-class English; occasional foreign accent in Chinese"],
        },
        {
          zh: ["付费方式", "支持 $9 / $29 一次性积分包（永不过期）或 $19/月会员", "主要以按月订阅为主，未用完额度通常月底清零"],
          en: ["Billing Flexibility", "One-time $9 / $29 credit packs (never expire) or $19/mo Pro", "Primarily monthly recurring subscriptions"],
        },
        {
          zh: ["情感演出与文字捏声", "BreezeBlue v2 Audio Tags + MiMo-V2.5 Voice Design（注册赠 100 积分试用）", "支持 Voice Design 与情感控制（高阶套餐）"],
          en: ["Expressive Acting & Voice Design", "BreezeBlue v2 Audio Tags + MiMo-V2.5 Voice Design (100 free trial credits)", "Voice Design & expressive controls on paid tiers"],
        },
        {
          zh: ["开源透明度", "核心平台基于 Apache-2.0 开源", "完全闭源商业平台"],
          en: ["Open Source", "Platform open-sourced under Apache-2.0", "Closed-source proprietary platform"],
        },
      ],
    },
    reasons: [
      {
        title: { zh: "无需订阅焦虑：积分包永不过期", en: "No Subscription Lock-In: Credits Never Expire" },
        desc: {
          zh: "低频创作者不用每月交“固定月租”，按需购买 $9（500 积分）或 $29（2,000 积分）随用随扣，命中缓存还免积分。",
          en: "Occasional creators can top up $9 or $29 credit packs once and use them at their own pace—with 0-credit repeat cache hits.",
        },
      },
      {
        title: { zh: "多引擎一站式切换", en: "Multiple Best-in-Class Engines in One Workspace" },
        desc: {
          zh: "不用在多个平台间来回切换账号：口播用免费 Chirp 3: HD，长文用 Kokoro，中文人设用 MiMo-V2.5，演戏用 BreezeBlue v2。",
          en: "Combine Google Chirp 3: HD, Kokoro-82M, Xiaomi MiMo-V2.5, and BreezeBlue v2 inside a single studio.",
        },
      },
    ],
    migrationSteps: [
      {
        zh: "直接打开 VoxoraTTS 工作台，无需登录即可免费试听并下载 Google Chirp 3: HD 与 Kokoro 音色。",
        en: "Open VoxoraTTS Studio and synthesize free Google Chirp 3: HD or Kokoro MP3s immediately without even logging in.",
      },
      {
        zh: "使用邮箱验证码、Google 或 GitHub 免费注册，自动领取 100 试用积分（无需绑卡）。",
        en: "Sign up free with Email OTP, Google, or GitHub to claim 100 trial credits (no credit card required).",
      },
      {
        zh: "在收费面板测试小米 MiMo-V2.5-TTS「文字捏声」或 BreezeBlue v2 情感标签，满意后再按需购买永不过期积分包。",
        en: "Test Xiaomi MiMo-V2.5 Voice Design or BreezeBlue v2 Audio Tags with your trial credits, then top up only when needed.",
      },
    ],
    recommendedVoiceIds: [
      "cmn-CN-Chirp3-HD-Aoede",
      "en-US-Chirp3-HD-Aoede",
      "mimo_default",
      "mimo_voicedesign",
      "voc_xeh3w54cqvnp",
    ],
    faqs: [
      {
        q: {
          zh: "VoxoraTTS 免费版和 ElevenLabs 免费版最大的区别是什么？",
          en: "What is the biggest difference between VoxoraTTS Free and ElevenLabs Free?",
        },
        a: {
          zh: "VoxoraTTS 提供独立的 0 积分免费基础版（Google Chirp 3: HD / Neural2）和免费海量版（WaveNet / Kokoro，800 字/次），同时注册赠送 100 体验积分试用付费情感模型，对中文及多语种日常创作者更加友好。",
          en: "VoxoraTTS provides two dedicated 0-credit free tiers (Google Chirp 3: HD / Neural2 and WaveNet / Kokoro up to 800 chars/req) plus 100 free signup trial credits for expressive models.",
        },
      },
      {
        q: {
          zh: "如果合成失败会白白扣我的积分吗？",
          en: "Will failed requests waste my credits?",
        },
        a: {
          zh: "不会。VoxoraTTS 内置幂等缓存与自动退款机制：相同文本重复生成 0 积分秒出，上游异常失败会自动全额退还积分。",
          en: "Never. Repeat cache hits cost 0 credits, and any upstream synthesis failure triggers an automatic full credit refund.",
        },
      },
    ],
  },
  {
    slug: "edge-tts-alternative",
    competitorName: "Edge-TTS",
    title: {
      zh: "Edge-TTS 稳定免费替代方案：告别 403 限流与接口失效",
      en: "Reliable Free Alternative to Edge-TTS: No More 403 Rate Limits",
    },
    seoTitle: {
      zh: "Edge-TTS 替代方案 — 稳定免费 Google Chirp 3: HD & Kokoro 在线配音",
      en: "Best Edge-TTS Alternative (2026) — Reliable Free Chirp 3 HD & Kokoro TTS",
    },
    seoDescription: {
      zh: "Edge-TTS 频繁报错 403 / 断连 / 无法商用？试试 VoxoraTTS：官方合规接入 Google Cloud Chirp 3: HD、Neural2、WaveNet 与开源 Kokoro TTS，免费在线配音并提供更高自然度。",
      en: "Tired of unofficial Edge-TTS 403 errors and broken WebSockets? Switch to VoxoraTTS for reliable, official Google Cloud Chirp 3: HD, Neural2, WaveNet, and Kokoro TTS online for free.",
    },
    answerSummary: {
      zh: "非官方 edge-tts 脚本依赖逆向接口，经常出现 403 拒绝访问、突发断连及合规风险。VoxoraTTS 直接通过官方合规渠道提供免费 Google Cloud Chirp 3: HD（自然度显著超越传统 Edge 声线）、Neural2、WaveNet 与开源 Kokoro TTS，无需折腾代理或 Python 依赖，即开即用导出 MP3。",
      en: "Unofficial edge-tts wrappers frequently break with 403 errors, WebSocket disconnects, and compliance risks. VoxoraTTS delivers official Google Cloud Chirp 3: HD (significantly more natural than legacy Edge voices), Neural2, WaveNet, and Open-Source Kokoro TTS—free in the browser with zero proxy or Python maintenance.",
    },
    comparisonTable: {
      headers: {
        zh: ["维度", "VoxoraTTS", "非官方 Edge-TTS 工具"],
        en: ["Dimension", "VoxoraTTS", "Unofficial Edge-TTS"],
      },
      rows: [
        {
          zh: ["稳定性", "官方云接口 + 多模型自动容灾，长期稳定", "逆向私有接口，频繁出现 403 / 握手超时"],
          en: ["Reliability", "Official cloud APIs + multi-model fallback", "Unofficial reverse-engineered endpoint prone to 403 breaks"],
        },
        {
          zh: ["音质上限", "免费 Chirp 3: HD 对话级高清 + 收费 MiMo-V2.5 / BreezeBlue v2", "停留在传统神经网络朗读质感，缺少现代呼吸感与情感标签"],
          en: ["Voice Quality", "Free Chirp 3: HD + expressive MiMo-V2.5 & BreezeBlue v2", "Older neural cadence without modern Audio Tags or Voice Design"],
        },
        {
          zh: ["使用门槛", "网页打开即用，自动识语种，一键下载 MP3", "需安装 Python / 命令行或寻找可用第三方镜像"],
          en: ["Ease of Use", "Instant web studio with auto language detection & MP3 download", "Requires CLI / Python maintenance or unstable mirrors"],
        },
        {
          zh: ["情感控制", "支持自然语言指令、文字捏声与 (laughs)/[笑] 标签", "仅支持基础语速与音调调节"],
          en: ["Expressive Control", "Style prompts, Voice Design & inline Audio Tags", "Basic rate and pitch sliders only"],
        },
      ],
    },
    reasons: [
      {
        title: { zh: "音质跨代升级：从传统朗读到 Chirp 3: HD", en: "Generational Quality Leap: Chirp 3: HD" },
        desc: {
          zh: "同样 0 成本免费使用，Google Chirp 3: HD 在中文与英文口语自然度上远超老一代晓晓/云希式平直播报。",
          en: "Still 0 credits, yet Google Chirp 3: HD sounds noticeably more conversational and human than legacy Edge voices.",
        },
      },
      {
        title: { zh: "长文与情感一站式平滑升级", en: "Seamless Upgrade Path to Expressive Models" },
        desc: {
          zh: "日常长文用免费海量版（WaveNet / Kokoro，800 字/次），需要爆发力与情绪演出时无缝切到 MiMo-V2.5 或 BreezeBlue v2。",
          en: "Use Free Massive (800 chars/req) for everyday narration, and step up to MiMo-V2.5 or BreezeBlue v2 for hero scripts.",
        },
      },
    ],
    migrationSteps: [
      {
        zh: "粘贴原本用于 Edge-TTS 的脚本文案到 VoxoraTTS，系统会自动识别中/英/日/韩/欧文语种。",
        en: "Paste your existing Edge-TTS script into VoxoraTTS—the studio auto-detects the language.",
      },
      {
        zh: "短口播（≤500 字）选 Google Chirp 3: HD 获取最高自然度；长文本（≤800 字）选免费海量版 WaveNet 或 Kokoro。",
        en: "Pick Google Chirp 3: HD (≤500 chars) for maximum realism, or Free Massive WaveNet / Kokoro (≤800 chars) for long passages.",
      },
      {
        zh: "点击合成即可在线波形试听并下载高质量 MP3，注册后每日免费额度提升至 30 次。",
        en: "Click Generate for instant waveform playback and MP3 download. Register free to boost daily limits to 30 generations/day.",
      },
    ],
    recommendedVoiceIds: [
      "cmn-CN-Chirp3-HD-Aoede",
      "cmn-CN-Chirp3-HD-Puck",
      "cmn-CN-Wavenet-A",
      "en-US-Standard-C",
      "en-US-Chirp3-HD-Puck",
    ],
    faqs: [
      {
        q: {
          zh: "为什么 Edge-TTS 最近经常报错 403？",
          en: "Why does edge-tts frequently fail with 403 errors?",
        },
        a: {
          zh: "因为开源社区的 edge-tts 依赖未公开的浏览器朗读接口，上游会不定期升级鉴权与 IP 风控导致脚本大面积失效。VoxoraTTS 通过官方合规渠道接入 Google Cloud TTS 与开源 Kokoro，避免此类突发性中断。",
          en: "Community edge-tts tools rely on an undocumented browser endpoint whose auth headers and IP rate limits change frequently. VoxoraTTS uses official cloud integrations and hosted open-source models for consistent uptime.",
        },
      },
    ],
  },
];

export function getVoiceLanguagePage(slug: string): VoiceLanguagePageConfig | undefined {
  return VOICE_LANGUAGE_PAGES.find((p) => p.slug === slug);
}

export function getModelLandingPage(slug: string): ModelPageConfig | undefined {
  return MODEL_LANDING_PAGES.find((p) => p.slug === slug);
}

export function getAlternativePage(slug: string): AlternativePageConfig | undefined {
  return ALTERNATIVE_PAGES.find((p) => p.slug === slug);
}

export function getVoicesForLanguagePage(
  page: VoiceLanguagePageConfig,
  sourceVoices: VoiceOption[] = PUBLIC_STATIC_VOICES
): VoiceOption[] {
  return sourceVoices.filter(page.matchVoice);
}

export function getVoicesForModelPage(
  page: ModelPageConfig,
  sourceVoices: VoiceOption[] = PUBLIC_STATIC_VOICES
): VoiceOption[] {
  return sourceVoices.filter(page.matchVoice);
}

export function getLocalizedText(text: BilingualText, locale: Locale): string {
  return locale === "en" ? text.en : text.zh;
}
