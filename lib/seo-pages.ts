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
      zh: "VoxoraTTS 提供 30+ 中文普通话 AI 音色：免费登录即可 0 积分使用云端 Google Chirp 3: HD / Neural2（500 字/次 MP3）与 WaveNet / Standard（800 字/次 MP3，每日 30 次）；收费版接入小米 MiMo-V2.5-TTS（5,000 字文字捏声）与 BreezeBlue v2（1,000 字情感标签，支持 [笑]/[叹气]），新注册赠 100 试用积分。",
      en: "VoxoraTTS offers 30+ Mandarin Chinese AI voices: sign in free for 0-credit cloud Google Chirp 3: HD & Neural2 (500 chars MP3) plus WaveNet & Standard (800 chars MP3, 30/day), or use Xiaomi MiMo-V2.5-TTS (5,000 chars Voice Design) and BreezeBlue v2 (1,000 chars inline Audio Tags) with 100 free signup trial credits.",
    },
    highlights: [
      {
        zh: "免费高清：Google Chirp 3: HD 普通话 6 大声线（Aoede、Kore、Leda、Charon、Puck、Orus），免费账号 0 积分直出。",
        en: "Free HD Mandarin: 6 Google Chirp 3: HD Mandarin personas (Aoede, Kore, Leda, Charon, Puck, Orus) at 0 credits with a free account.",
      },
      {
        zh: "长文朗读：云端 WaveNet / Standard 支持单次 800 字（MP3）；免登录本地离线模型 Supertonic 3 / Kokoro-82M 支持单次 3,000 字（WAV）。",
        en: "Long-text reading: cloud WaveNet & Standard handle 800 chars/req (MP3); no-login local Supertonic 3 & Kokoro-82M handle 3,000 chars/req (WAV).",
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
          en: "Do I need to pay or sign up to use Chinese Mandarin voices?",
        },
        a: {
          zh: "不需要付费。云端 Google Chirp 3: HD / Neural2（500 字/次）与 WaveNet / Standard（800 字/次）需免费注册/登录后 0 积分使用（每日 30 次 MP3），并获赠 100 试用积分体验 MiMo-V2.5 与 BreezeBlue v2；浏览器本地离线模型（Supertonic 3 / Kokoro-82M，3,000 字 WAV）完全免登录。",
          en: "Never paid for free tiers. Cloud Google Chirp 3: HD & Neural2 (500 chars) and WaveNet/Standard (800 chars) are 0 credits with a free account (30/day MP3 + 100 trial credits for MiMo-V2.5 & BreezeBlue v2). Browser-local Supertonic 3 & Kokoro-82M (3,000 chars WAV) require no login at all.",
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
        zh: "免登录浏览器本地 Kokoro-82M（af_heart、am_michael、bf_emma 等 8 款美/英音）：0 积分、3,000 字/次、24 kHz WAV 离线零上传。",
        en: "No-login browser-local Kokoro-82M (8 US/UK voices incl. af_heart, am_michael, bf_emma): 0 credits, 3,000 chars/req, 24 kHz WAV.",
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
          zh: "推荐 Google Chirp 3: HD（Aoede、Kore、Puck、Charon，免费登录 500 字/次 MP3）用于自然对话和频道口播；若单段长达 3,000 字符或希望免登录离线合成，首选浏览器本地 Kokoro-82M（af_heart、am_michael、bf_emma，24 kHz WAV）。",
          en: "Google Chirp 3: HD (Aoede, Kore, Puck, Charon; 500 chars MP3 with free account) delivers the most natural conversational cadence for YouTube narration. For long scripts up to 3,000 characters with zero login or upload, use browser-local Kokoro-82M (af_heart, am_michael, bf_emma; 24 kHz WAV).",
        },
      },
    ],
  },
  {
    slug: "japanese-tts",
    eyebrow: { zh: "REALISTIC JAPANESE AI TTS", en: "REALISTIC JAPANESE AI TTS" },
    title: {
      zh: "免费逼真日语 AI 配音与文字转语音（ja-JP · 即时 MP3）",
      en: "Realistic Japanese TTS — Free AI Voice Generator (ja-JP MP3)",
    },
    seoTitle: {
      zh: "免费逼真日语 AI 配音（7 款音色）— Chirp 3: HD / Supertonic 3 离线",
      en: "Realistic Japanese TTS Free Online (7 AI Voices, No Signup)",
    },
    seoDescription: {
      zh: "免注册免费体验 7 款逼真日语（ja-JP）AI 文字转语音：云端 Google Chirp 3: HD（Aoede/Charon）与 Neural2 东京男女声 + 浏览器本地 Supertonic 3（单次 3,000 字离线合成），0 积分一键导出 MP3/WAV。",
      en: "Realistic Japanese text to speech online free with no signup. Try 7 natural Tokyo (ja-JP) voices: Google Chirp 3: HD, Neural2, plus browser-local Supertonic 3 (3,000 chars offline WAV/MP3).",
    },
    answerSummary: {
      zh: "VoxoraTTS 免费提供 7 款逼真的东京标准日语（ja-JP）AI 音色，全部消耗 0 积分：包含 2 款免登录浏览器本地 Supertonic 3 声线（Yuki、Ren，单次最高 3,000 字、44.1 kHz WAV 离线零上传），以及免费注册/登录即可用的 5 款云端 Google Chirp 3: HD（Aoede、Charon）与 Neural2 声线（500 字/次 MP3，每日 30 次）。",
      en: "VoxoraTTS provides 7 realistic Tokyo Japanese (ja-JP) AI voices completely free (0 credits): 2 no-login browser-local Supertonic 3 voices (Yuki, Ren, up to 3,000 chars in 44.1 kHz WAV offline), plus 5 cloud Google Chirp 3: HD & Neural2 voices with a free account (500 chars MP3, 30/day).",
    },
    highlights: [
      {
        zh: "真人对话质感：Google Chirp 3: HD 日语女声 Aoede 与沉稳男声 Charon，免费账号 0 积分直出 MP3。",
        en: "Lifelike conversational Japanese: Google Chirp 3: HD female (Aoede) and grounded male (Charon) voices at 0 credits with a free account.",
      },
      {
        zh: "浏览器本地长文离线合成：Supertonic 3（Yuki / Ren）免登录、最高 3,000 字、0 上传、WebGPU/WASM 44.1 kHz WAV 输出。",
        en: "No-login browser-local synthesis: Supertonic 3 (Yuki & Ren) handles up to 3,000 chars on-device in 44.1 kHz WAV with zero upload.",
      },
      {
        zh: "支持 0.5x – 2.0x 语速调节（Neural2 & Supertonic 3），非常适合日语听力精听、动漫解说与出海视频。",
        en: "0.5x–2.0x speed tuning (Neural2 & Supertonic 3) for JLPT listening practice, anime explainers, and narration.",
      },
    ],
    defaultStudioVoiceId: "ja-JP-Chirp3-HD-Aoede",
    matchVoice: (v) => v.languageGroup === "ja",
    faqs: [
      {
        q: {
          zh: "Which free Japanese TTS voice sounds most realistic?",
          en: "Which free Japanese TTS voice sounds most realistic?",
        },
        a: {
          zh: "追求最逼真自然的东京日语对话感，首选 Google Chirp 3: HD 的 Aoede（女声）和 Charon（男声）；需要 3,000 字超长日文隐私离线合成时，推荐选择免登录本地通道的 Supertonic 3（Yuki / Ren，44.1 kHz WAV）。",
          en: "Google Chirp 3: HD Aoede (female) and Charon (male) deliver the most realistic conversational Tokyo Japanese. For private no-login offline narration up to 3,000 characters, choose browser-local Supertonic 3 (Yuki or Ren, 44.1 kHz WAV).",
        },
      },
      {
        q: {
          zh: "日语配音免费吗？需要登录吗？",
          en: "Is this Japanese AI voice generator free, and is signup required?",
        },
        a: {
          zh: "完全免费（0 积分）。浏览器本地 Supertonic 3（Yuki / Ren，3,000 字 44.1 kHz WAV）无需注册即可无限次离线使用；云端 5 款 Google 日语音色（MP3，500 字/次）需免费注册/登录后使用（每日 30 次，另赠 100 付费体验积分）。",
          en: "Yes—all 7 Japanese voices cost 0 credits. Browser-local Supertonic 3 (Yuki & Ren, 3,000 chars 44.1 kHz WAV) requires NO signup and has no server cap; the 5 cloud Google voices (MP3, 500 chars) require a free account (30/day + 100 trial credits).",
        },
      },
    ],
  },
  {
    slug: "korean-tts",
    eyebrow: { zh: "FREE KOREAN AI VOICE GENERATOR", en: "FREE KOREAN AI VOICE GENERATOR" },
    title: {
      zh: "免费韩语 AI 配音与文字转语音（14 款首尔 ko-KR 音色 · 云端+本地离线）",
      en: "Free Korean AI Voice Generator & Text to Speech (14 Seoul Voices)",
    },
    seoTitle: {
      zh: "免费韩语 AI 配音（14 款首尔音色）— 免注册在线 MP3 / 本地离线",
      en: "Free Korean Text to Speech (14 Voices, No Signup)",
    },
    seoDescription: {
      zh: "免注册免费在线韩语（ko-KR）文字转语音：14 款自然首尔男女声覆盖云端 Google Chirp 3: HD（6 款）、Neural2（2 款）、WaveNet（4 款，800 字）及浏览器本地 Supertonic 3（2 款，3,000 字离线 44.1 kHz），0 积分导出 MP3/WAV。",
      en: "Free AI voice generator for Korean text to speech (ko-KR) with no signup. 14 natural Seoul voices: Google Chirp 3: HD (6), Neural2 (2), WaveNet (4) + browser-local Supertonic 3 offline (3,000 chars WAV/MP3).",
    },
    answerSummary: {
      zh: "VoxoraTTS 免费提供 14 款标准首尔韩语（ko-KR）AI 音色，全部消耗 0 积分：包含 2 款免登录浏览器本地 Supertonic 3 声线（Sora、Jun，单次最高 3,000 字、44.1 kHz WAV 离线零上传），以及免费注册/登录即可用的 12 款云端声线（6 款 Google Chirp 3: HD、2 款 Neural2、4 款长文 WaveNet 800 字/次，每日 30 次 MP3）。",
      en: "VoxoraTTS offers 14 natural Seoul Korean (ko-KR) AI voices completely free (0 credits): 2 no-login browser-local Supertonic 3 voices (Sora & Jun, up to 3,000 chars, 44.1 kHz WAV offline with zero upload), plus 12 cloud voices with a free account (6 Google Chirp 3: HD, 2 Neural2, and 4 WaveNet up to 800 chars, 30/day MP3).",
    },
    highlights: [
      {
        zh: "6 款新一代 Google Chirp 3: HD 首尔男女声（Kore/Aoede/Leda 女声 + Puck/Charon/Orus 男声），免费账号 0 积分直出。",
        en: "6 next-gen Google Chirp 3: HD Seoul voices (female: Kore, Aoede, Leda; male: Puck, Charon, Orus) at 0 credits with a free account.",
      },
      {
        zh: "2 款浏览器本地 Supertonic 3 原生韩语声线（Sora / Jun）：免登录、最高 3,000 字、WebGPU/WASM 44.1 kHz WAV 零上传。",
        en: "2 no-login browser-local Supertonic 3 native Korean voices (Sora & Jun): up to 3,000 chars via WebGPU/WASM in 44.1 kHz WAV.",
      },
      {
        zh: "4 款 Google WaveNet 韩语音色（Seoyeon、Jisoo、Minho、Doyun），免费账号 0 积分支持单次最高 800 字云端 MP3 与语速调节。",
        en: "4 Google WaveNet Korean voices (Seoyeon, Jisoo, Minho, Doyun) at 0 credits with a free account (800 chars & speed control).",
      },
    ],
    defaultStudioVoiceId: "ko-KR-Chirp3-HD-Kore",
    matchVoice: (v) => v.languageGroup === "ko",
    faqs: [
      {
        q: {
          zh: "Which free Korean AI voice sounds most natural for YouTube and podcasts?",
          en: "Which free Korean AI voice sounds most natural for YouTube and podcasts?",
        },
        a: {
          zh: "追求广播级云端自然度，首选 Google Chirp 3: HD（女声 Kore/Aoede，男声 Puck/Charon）；需要一次性生成 3,000 字长篇韩文且不想上传文本到云端时，推荐切换至本地通道的 Supertonic 3（Sora / Jun，44.1 kHz WAV）。",
          en: "For studio cloud realism, pick Google Chirp 3: HD (female: Kore/Aoede, male: Puck/Charon). For 3,000-character long Korean scripts or offline privacy, switch to browser-local Supertonic 3 (Sora or Jun, 44.1 kHz WAV).",
        },
      },
      {
        q: {
          zh: "免费韩语文字转语音需要注册或绑卡吗？",
          en: "Is this Korean text-to-speech generator free, and is signup required?",
        },
        a: {
          zh: "完全免费（0 积分、无需绑卡）。浏览器本地 Supertonic 3（Sora / Jun，3,000 字 44.1 kHz WAV）无需注册即可无限次离线使用；云端 12 款 Google 韩语音色（Chirp 3: HD / Neural2 / WaveNet，MP3）需免费注册/登录后使用（每日 30 次，另赠 100 付费体验积分）。",
          en: "Yes—all 14 Korean voices cost 0 credits with no credit card required. Browser-local Supertonic 3 (Sora & Jun, 3,000 chars 44.1 kHz WAV) needs NO signup and has no server cap; the 12 cloud Google voices (MP3) require a free account (30/day + 100 trial credits for paid models).",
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
      zh: "Google Cloud Chirp 3: HD 免费在线试用（38+ 全球多语种音色）",
      en: "Google Chirp 3: HD Free Online TTS — 38+ Lifelike Global Voices",
    },
    seoTitle: {
      zh: "Google Chirp 3: HD 免费在线配音 — 38+ 全球多语种超自然高清音色",
      en: "Google Chirp 3: HD Free Online TTS — Try 38+ Voices Free (No GCP Needed)",
    },
    seoDescription: {
      zh: "无需配置 Google Cloud API Key，免费在线体验 38+ 款 Google Chirp 3: HD 超自然语音：支持中文、英语、韩语（6 款）、日语、法德西葡意俄阿印等 15+ 语种，0 积分下载 MP3。",
      en: "Use Google Cloud Chirp 3: HD online for free with no GCP billing or API key. 38+ lifelike voices across English, Chinese, Korean (6 voices), Japanese, French, German, Spanish, and 15+ languages.",
    },
    answerSummary: {
      zh: "Google Chirp 3: HD 是 Google Cloud 最新一代对话级高清语音模型，具有极高的自然呼吸感与语调起伏。在 VoxoraTTS 上，你无需绑定 GCP 信用卡或写代码，即可 0 积分免费使用 38+ 款覆盖全球 15+ 语种的 Chirp 3: HD 声线（单次最高 500 字），并支持跨语种同名声线自动切换。",
      en: "Google Cloud Chirp 3: HD is Google's latest conversational HD speech model with realistic breath and prosody. On VoxoraTTS, use 38+ Chirp 3: HD voices across 15+ global languages—including English, Mandarin Chinese, Korean (6 voices), Japanese, French, German, and Spanish—completely free (0 credits, up to 500 chars/req) with no GCP account or credit card required.",
    },
    pricingTier: "free",
    maxChars: 500,
    studioTab: "free",
    defaultStudioVoiceId: "cmn-CN-Chirp3-HD-Aoede",
    specs: [
      { label: { zh: "使用费用", en: "Cost" }, value: { zh: "0 积分（永久免费）", en: "0 Credits (Free Forever)" } },
      { label: { zh: "单次字数上限", en: "Max Length" }, value: { zh: "500 字符 / 次", en: "500 chars / request" } },
      { label: { zh: "覆盖语种", en: "Languages" }, value: { zh: "15+ 全球语种（38+ 声线）", en: "15+ Languages (38+ Voices)" } },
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
      zh: "小米 MiMo-V2.5-TTS 免费试用 — 9 大官方音色 + 文字捏声 Voice Design",
      en: "Xiaomi MiMo-V2.5-TTS Online Free Trial & Voice Design",
    },
    seoDescription: {
      zh: "免费在线体验小米 MiMo-V2.5-TTS 语音合成：内置冰糖、茉莉、苏打、白桦、Mia、Chloe 等 9 个官方中英音色与「文字捏声」Voice Design，注册即送 100 试用积分，无需绑卡。",
      en: "Try Xiaomi MiMo TTS online free (100 trial credits, no card). Audition 9 official MiMo-V2.5-TTS Chinese/English voices plus natural-language Voice Design in one click.",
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
    badge: { zh: "浏览器本地开源 · 3,000 字免费", en: "Browser-Local Open Source · 3,000 Chars Free" },
    title: {
      zh: "Kokoro-82M 开源 TTS 浏览器本地免费体验（无需部署 GPU）",
      en: "Kokoro-82M Free Online TTS — Browser-Local Voices (af_heart, am_michael, bf_emma)",
    },
    seoTitle: {
      zh: "Kokoro-82M 免费在线试用 — 浏览器本地离线运行（免 GPU）",
      en: "Kokoro-82M Free Online — Run in Browser (No GPU)",
    },
    seoDescription: {
      zh: "无需安装 Python 或显卡，在浏览器本地直接运行 Kokoro-82M 开源语音模型：8 款免登录美英式本地音色（af_heart、af_bella、af_nicole、af_sarah、am_michael、am_fenrir、bf_emma、bm_george，首次缓存 ~92 MB，最高 3,000 字 24 kHz WAV 离线隐私合成）。",
      en: "Try Kokoro-82M (Kokoro 82M) free in your browser with no GPU or signup. 8 local ONNX/WASM US/UK English voices (af_heart, am_michael, bf_emma, ~92 MB cache) up to 3,000 chars in 24 kHz WAV.",
    },
    answerSummary: {
      zh: "Kokoro-82M 是仅有 8200 万参数却在自然度上媲美大型闭源模型的 Apache-2.0 开源 TTS 明星。VoxoraTTS 公开站点默认内置 8 款浏览器本地美/英式英语声线（af_heart、af_bella、af_nicole、af_sarah、am_michael、am_fenrir、bf_emma、bm_george）：通过 ONNX/WASM 直接在你的浏览器本地推理，免登录、0 积分、隐私不上传，首次缓存约 92 MB，单次支持高达 3,000 字符并导出 24 kHz WAV。另有 5 款中文普通话声线（zf_xiaoxiao、zf_xiaoyi、zf_xiaoni、zm_yunxi、zm_yunyang）仅在自建开源云端节点启用时可用，未默认纳入公开目录。",
      en: "Kokoro-82M is a viral 82M-parameter Apache-2.0 open-source TTS model rivaling much larger cloud voices. VoxoraTTS ships 8 browser-local US/UK English voices by default (af_heart, af_bella, af_nicole, af_sarah, am_michael, am_fenrir, bf_emma, bm_george): running 100% locally via ONNX/WASM with no login, 0 credits, ~92 MB one-time cache, up to 3,000 characters per synthesis, and 24 kHz WAV output. The 5 Mandarin voices (zf_xiaoxiao, zf_xiaoyi, zf_xiaoni, zm_yunxi, zm_yunyang) are optional self-hosted cloud-node voices and are not enabled in the default public catalog.",
    },
    pricingTier: "free",
    maxChars: 3000,
    studioTab: "free",
    defaultStudioVoiceId: "af_heart",
    specs: [
      { label: { zh: "使用费用", en: "Cost" }, value: { zh: "免登录 · 0 积分（本地无限次）", en: "No login · 0 Credits (Unlimited local)" } },
      { label: { zh: "单次上限与格式", en: "Limit & Format" }, value: { zh: "3,000 字 · 24 kHz WAV", en: "3,000 chars · 24 kHz WAV" } },
      { label: { zh: "公开内置声线", en: "Public Voices" }, value: { zh: "8 款浏览器本地美/英音", en: "8 Browser-Local US/UK Voices" } },
      { label: { zh: "首载缓存与架构", en: "Cache & Runtime" }, value: { zh: "~92 MB 一次性缓存 · ONNX/WASM", en: "~92 MB one-time cache · ONNX/WASM" } },
    ],
    comparisonTable: {
      headers: {
        zh: ["音色 ID", "风格与口音", "运行方式", "单次上限"],
        en: ["Voice ID", "Accent & Style", "Runtime", "Max Chars"],
      },
      rows: [
        {
          zh: ["af_heart / af_bella", "美式女声（A 级旗舰 · 播客/口播首选）", "浏览器本地 ONNX/WASM（免登录）", "3,000 字符 · WAV"],
          en: ["af_heart / af_bella", "US Female (Grade-A flagship · podcasts & narration)", "Browser-Local ONNX/WASM (No login)", "3,000 chars · WAV"],
        },
        {
          zh: ["af_nicole / af_sarah", "美式女声（轻柔 ASMR / 清晰讲解）", "浏览器本地 ONNX/WASM（免登录）", "3,000 字符 · WAV"],
          en: ["af_nicole / af_sarah", "US Female (Soft ASMR / clear explainer)", "Browser-Local ONNX/WASM (No login)", "3,000 chars · WAV"],
        },
        {
          zh: ["am_michael / am_fenrir", "美式男声（清晰播报 / 深沉纪录片有声书）", "浏览器本地 ONNX/WASM（免登录）", "3,000 字符 · WAV"],
          en: ["am_michael / am_fenrir", "US Male (Studio-clean narrator / deep audiobook)", "Browser-Local ONNX/WASM (No login)", "3,000 chars · WAV"],
        },
        {
          zh: ["bf_emma / bm_george", "英式男女声（优雅英伦腔 · 文学/科普）", "浏览器本地 ONNX/WASM（免登录）", "3,000 字符 · WAV"],
          en: ["bf_emma / bm_george", "UK Female & Male (Polished British narration)", "Browser-Local ONNX/WASM (No login)", "3,000 chars · WAV"],
        },
        {
          zh: ["zf_xiaoxiao 等 5 款", "中文普通话男女声（可选自建扩展，公开站未默认开启）", "自建开源云端节点（可选）", "800 字符"],
          en: ["zf_xiaoxiao (+4 ZH)", "Mandarin Chinese (optional self-hosted, not enabled publicly)", "Self-hosted Open-Source Node", "800 chars"],
        },
      ],
    },
    useCases: [
      {
        title: { zh: "长文、博客与英文有声书隐私朗读", en: "Private Long-Form Articles & Audiobooks" },
        desc: {
          zh: "最高 3,000 字符在浏览器本地直接完成推理，文本不上传服务器，支持离线反复试听与下载。",
          en: "Synthesize up to 3,000 characters privately inside your browser with am_michael, af_heart, or bf_emma—no text leaves your device.",
        },
      },
      {
        title: { zh: "开发者选型前快速试听 Kokoro-82M 音色", en: "Instant Audition of Kokoro-82M Voice IDs" },
        desc: {
          zh: "无需配置 Python/PyTorch，直接对比 af_heart、am_michael、am_fenrir、bf_emma、bm_george 等热门音色效果。",
          en: "Audition af_heart, am_michael, am_fenrir, bf_emma, and bm_george directly in your browser without Python or GPU setup.",
        },
      },
    ],
    matchVoice: (v) => v.provider === "opensource",
    faqs: [
      {
        q: {
          zh: "如何在浏览器里直接试用 Kokoro-82M 的 am_michael 或 af_heart？",
          en: "How do I try Kokoro-82M voices like am_michael or af_heart online?",
        },
        a: {
          zh: "点击下方音色卡片中的「去工作台配音」即可直达对应音色。首次使用会自动在浏览器缓存轻量级 ONNX 权重，之后无需联网上传文案即可本地合成长达 3,000 字符的音频。",
          en: "Click 'Use in Studio' on any voice card below (such as am_michael or af_heart). Your browser caches the compact ONNX model once, then synthesizes up to 3,000 characters locally with zero API fees.",
        },
      },
      {
        q: {
          zh: "Kokoro-82M 支持哪些语言和音色？",
          en: "Which languages and voices are included for Kokoro-82M on VoxoraTTS?",
        },
        a: {
          zh: "共包含 13 款精选声线：8 款浏览器本地美/英式英语声线（af_heart、af_bella、af_nicole、af_sarah、am_michael、am_fenrir、bf_emma、bm_george）和 5 款中文普通话声线（zf_xiaoxiao、zf_xiaoyi、zf_xiaoni、zm_yunxi、zm_yunyang）。",
          en: "VoxoraTTS offers 13 curated Kokoro-82M voices: 8 browser-local US & UK English voices (af_heart, af_bella, af_nicole, af_sarah, am_michael, am_fenrir, bf_emma, bm_george) plus 5 Mandarin Chinese voices.",
        },
      },
    ],
  },
  {
    slug: "supertonic-3",
    badge: { zh: "浏览器本地 · 31 语种免费离线", en: "Browser-Local · 31 Languages Free" },
    title: {
      zh: "Supertonic 3 浏览器本地 31 语种 AI TTS（韩语 / 日语 / 欧语免费离线）",
      en: "Supertonic 3 Browser-Local TTS — Free 31-Language AI Voice (Korean, Japanese & More)",
    },
    seoTitle: {
      zh: "Supertonic 3 免费在线试用 — 浏览器本地 31 语种离线 TTS",
      en: "Supertonic 3 Free Online — 31-Language Browser TTS",
    },
    seoDescription: {
      zh: "无需安装 Python 或购买 GPU，直接在浏览器本地运行韩国 Supertone 开源 Supertonic 3（99M ONNX）：支持韩语、日语、英语、法德西等 31 种语言，单次 3,000 字 44.1kHz 免费隐私合成。",
      en: "Run Supertone Supertonic 3 (99M ONNX) free in your browser via WebGPU/WASM: 31 languages (Korean, Japanese, English & European), 44.1 kHz WAV, 3,000 chars offline with zero upload.",
    },
    answerSummary: {
      zh: "Supertonic 3 是韩国语音公司 Supertone 推出的 99M 轻量级端侧多语种 TTS（ONNX Runtime + OpenRAIL-M / MIT），单个模型即可在浏览器本地通过 WebGPU/WASM 离线合成韩语、日语、英语、法语、德语、西班牙语、阿拉伯语、印地语、越南语等 31 种语言的 44.1kHz 高清人声，无需上传文本到云端，单次支持高达 3,000 字符。",
      en: "Supertonic 3 is Supertone's compact 99M-parameter on-device TTS engine running 100% locally in your browser via ONNX Runtime Web (WebGPU with WASM fallback). A single cached model synthesizes studio-clear 44.1 kHz speech across 31 languages—including Korean, Japanese, English, French, German, Spanish, Arabic, Hindi, and Vietnamese—up to 3,000 characters with zero cloud uploads.",
    },
    pricingTier: "free",
    maxChars: 3000,
    studioTab: "free",
    defaultStudioVoiceId: "st3_f1_ko",
    specs: [
      { label: { zh: "使用费用", en: "Cost" }, value: { zh: "0 积分（浏览器本地零成本）", en: "0 Credits (100% Free Local)" } },
      { label: { zh: "支持语种", en: "Languages" }, value: { zh: "31 国语言（韩/日/英/欧/阿/印/越等）", en: "31 Languages (KO, JA, EN, EU, AR, HI, VI...)" } },
      { label: { zh: "单次字数上限", en: "Max Length" }, value: { zh: "3,000 字符 / 次", en: "3,000 chars / synthesis" } },
      { label: { zh: "输出与引擎", en: "Audio & Runtime" }, value: { zh: "44.1 kHz WAV · 99M WebGPU/WASM", en: "44.1 kHz WAV · 99M WebGPU/WASM" } },
    ],
    comparisonTable: {
      headers: {
        zh: ["对比维度", "Supertonic 3（浏览器本地）", "Kokoro-82M（浏览器本地）", "Google Chirp 3: HD（云端免费）"],
        en: ["Dimension", "Supertonic 3 (Browser Local)", "Kokoro-82M (Browser Local)", "Google Chirp 3: HD (Cloud Free)"],
      },
      rows: [
        {
          zh: ["本地支持语言", "31 国语言（韩/日/英/法/德/西/俄/阿/印/越等）", "美式 & 英式英语（8 声线）", "云端 15+ 语种（含中文/韩语/日语）"],
          en: ["Local Languages", "31 languages (KO, JA, EN, FR, DE, ES, RU, AR, HI, VI...)", "US & UK English (8 voices)", "Cloud 15+ languages (ZH, KO, JA, EN...)"],
        },
        {
          zh: ["首次模型缓存", "约 398 MB（仅首次下载，永久本地缓存）", "约 92 MB（轻量极速）", "0 MB（云端秒出）"],
          en: ["One-Time Cache", "~398 MB (cached permanently in browser)", "~92 MB (ultra-light)", "0 MB (instant cloud)"],
        },
        {
          zh: ["隐私与字数上限", "文本不离开设备 · 单次 3,000 字", "文本不离开设备 · 单次 3,000 字", "云端合成 · 单次 500 字"],
          en: ["Privacy & Limit", "100% private on-device · 3,000 chars", "100% private on-device · 3,000 chars", "Cloud synthesis · 500 chars"],
        },
        {
          zh: ["硬件要求", "WebGPU 加速 + CPU/WASM 自动回退", "WebGPU / WASM CPU", "任意设备"],
          en: ["Hardware", "WebGPU accelerated + WASM CPU fallback", "WebGPU / WASM CPU", "Any device"],
        },
      ],
    },
    useCases: [
      {
        title: { zh: "韩语 / 日语离线听力与长文朗读", en: "Offline Korean & Japanese Reading Practice" },
        desc: {
          zh: "由韩国语音团队 Supertone 打造，韩语与日语自然度极高，首次缓存后可离线反复合成长达 3,000 字符的文章与笔记。",
          en: "Built by Korean voice AI team Supertone, delivering natural Korean and Japanese narration up to 3,000 characters completely offline after first load.",
        },
      },
      {
        title: { zh: "多语种隐私文档本地朗读", en: "Private 31-Language Document Narration" },
        desc: {
          zh: "覆盖 31 种语言且所有推理均在浏览器内完成，适合企业内部资料、学习草稿等不想上传第三方服务器的文本。",
          en: "Synthesize drafts across 31 languages directly on your device—zero text leaves your browser.",
        },
      },
    ],
    matchVoice: (v) => v.browserEngine === "supertonic",
    faqs: [
      {
        q: {
          zh: "Supertonic 3 在浏览器里首次加载需要下载多大？之后还会重复下载吗？",
          en: "How big is the initial Supertonic 3 download, and is it cached?",
        },
        a: {
          zh: "首次使用时会下载约 398 MB 的 4 个 ONNX 权重文件并自动存入浏览器 Cache Storage；后续刷新或再次打开会直接从本地缓存秒级加载，无需重复下载。",
          en: "The first run downloads ~398 MB of ONNX weights and stores them permanently in Browser Cache Storage. Subsequent visits load locally with zero re-download.",
        },
      },
      {
        q: {
          zh: "没有独立显卡或不支持 WebGPU 的电脑/浏览器能跑 Supertonic 3 吗？",
          en: "Does Supertonic 3 work without WebGPU or a dedicated GPU?",
        },
        a: {
          zh: "可以。VoxoraTTS 的 Supertonic 3 引擎会优先调用 WebGPU 加速，若设备不支持则自动无缝回退到 ONNX Runtime WebAssembly (CPU) 模式运行。",
          en: "Yes. VoxoraTTS prefers WebGPU when available and automatically falls back to ONNX Runtime WebAssembly (CPU) on devices without WebGPU.",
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
          zh: ["永久免费模型", "免登录本地 Supertonic 3（31 语种）& Kokoro-82M（3,000 字 WAV）+ 免费登录 Google Chirp 3: HD（500 字）/ WaveNet（800 字 MP3）", "免费版按月限额，多模型选择较少"],
          en: ["Free Forever Voices", "No-login local Supertonic 3 (31 langs) & Kokoro-82M (3,000 chars WAV) + free-account Google Chirp 3: HD (500) & WaveNet (800 chars MP3)", "Monthly capped free quota"],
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
          zh: "低频创作者不用每月交“固定月租”，按需购买 $9（10,000 积分）或 $29（40,000 积分）随用随扣，命中缓存还免积分。",
          en: "Occasional creators can top up $9 or $29 credit packs once and use them at their own pace—with 0-credit repeat cache hits.",
        },
      },
      {
        title: { zh: "多引擎一站式切换", en: "Multiple Best-in-Class Engines in One Workspace" },
        desc: {
          zh: "不用在多个平台间来回切换账号：口播用免费 Chirp 3: HD，长文离线用 Supertonic 3 / Kokoro-82M，中文人设用 MiMo-V2.5，演戏用 BreezeBlue v2。",
          en: "Combine Google Chirp 3: HD, browser-local Supertonic 3 & Kokoro-82M, Xiaomi MiMo-V2.5, and BreezeBlue v2 inside a single studio.",
        },
      },
    ],
    migrationSteps: [
      {
        zh: "直接打开 VoxoraTTS 工作台，免登录即可用浏览器本地 Supertonic 3（31 语种）与 Kokoro-82M（3,000 字 WAV）。",
        en: "Open VoxoraTTS Studio and run browser-local Supertonic 3 (31 languages) or Kokoro-82M (3,000 chars WAV) immediately with no login.",
      },
      {
        zh: "使用邮箱验证码、Google 或 GitHub 免费注册，解锁云端 Google Chirp 3: HD / WaveNet（0 积分 30 次/天）并自动领取 100 试用积分。",
        en: "Sign up free with Email OTP, Google, or GitHub to unlock 0-credit cloud Google TTS (30/day) and claim 100 trial credits (no card required).",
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
          zh: "VoxoraTTS 提供免登录无限次的浏览器本地模型（Supertonic 3 31 语种、Kokoro-82M，最高 3,000 字 WAV）、免费登录即享 0 积分云端 Google Chirp 3: HD（500 字）/ WaveNet（800 字 MP3，每日 30 次），同时注册赠送 100 体验积分试用付费情感模型。",
          en: "VoxoraTTS combines unlimited no-login browser-local models (Supertonic 3 in 31 languages & Kokoro-82M up to 3,000 chars WAV), 0-credit cloud Google Chirp 3: HD (500 chars) & WaveNet (800 chars MP3, free account, 30/day), plus 100 trial credits for expressive paid models.",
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
      zh: "Edge-TTS 免费替代方案（2026）— 彻底告别 403 报错与断流",
      en: "Best Free Edge-TTS Alternative (2026) — Fix 403 Errors",
    },
    seoDescription: {
      zh: "Edge-TTS 频繁报错 403 / 断连 / 无法商用？试试 VoxoraTTS：官方合规接入 Google Cloud Chirp 3: HD、Neural2、WaveNet 与浏览器本地 Kokoro / Supertonic 3，免 API Key 免费在线配音。",
      en: "Fix Edge-TTS 403 Forbidden & WebSocket errors free with no API key. Switch to official Google Chirp 3: HD, Neural2, WaveNet & browser-local Kokoro-82M / Supertonic 3 online.",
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
          zh: "日常长文用免登录浏览器本地 Supertonic 3 / Kokoro-82M（3,000 字 WAV）或免费登录云端 WaveNet（800 字 MP3），需要爆发力与情绪演出时切到 MiMo-V2.5 或 BreezeBlue v2。",
          en: "Use no-login local Supertonic 3 & Kokoro-82M (3,000 chars WAV) or free-account cloud WaveNet (800 chars MP3) for long reads, and MiMo-V2.5 / BreezeBlue v2 for hero scripts.",
        },
      },
    ],
    migrationSteps: [
      {
        zh: "粘贴原本用于 Edge-TTS 的脚本文案到 VoxoraTTS，系统会自动识别中/英/日/韩/欧文语种。",
        en: "Paste your existing Edge-TTS script into VoxoraTTS—the studio auto-detects the language.",
      },
      {
        zh: "想免登录离线合成（≤3,000 字 WAV），直接选本地 Supertonic 3 或 Kokoro-82M；短口播（≤500 字）可免费登录选 Google Chirp 3: HD，长文本（≤800 字）选 WaveNet / Standard。",
        en: "For no-login offline audio (≤3,000 chars WAV), pick local Supertonic 3 or Kokoro-82M; sign in free for Google Chirp 3: HD (≤500 chars MP3) or WaveNet/Standard (≤800 chars MP3).",
      },
      {
        zh: "点击合成即可在线波形试听并下载高质量 MP3 / WAV，免费账号云端每日 30 次、本地模型无限次。",
        en: "Click Generate for instant waveform playback and MP3/WAV download—30 cloud runs/day with a free account, unlimited browser-local runs.",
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
