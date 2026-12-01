export type Locale = "zh" | "en";

export const LOCALE_STORAGE_KEY = "voxora_locale";

export interface Dictionary {
  previewBanner: {
    badge: string;
    desc: string;
    vercelLink: string;
  };
  nav: {
    studio: string;
    pricing: string;
    history: string;
    credits: string;
    freeBadge: string;
    proBadge: string;
    freeTrialHint: string;
    signInGoogle: string;
    signOut: string;
    switchLangTitle: string;
  };
  footer: {
    by: string;
    license: string;
    studio: string;
    pricing: string;
    history: string;
  };
  studio: {
    title: string;
    subtitle: string;
    freeChip: string;
    proChip: string;
    leadBannerTitle: string;
    leadBannerDesc: string;
    leadBannerCta: string;
    leadBannerPricing: string;
    enginePro: string;
    engineFree: string;
    useSample: string;
    clear: string;
    audioTagsLabel: string;
    instructionsLabel: string;
    instructionsPlaceholder: string;
    placeholderPro: string;
    placeholderFree: string;
    charsLabel: string;
    unitsFormula: (cjk: number, other: number, units: number) => string;
    freeCostLabel: string;
    proCostLabel: (credits: number) => string;
    breezeBillingHintPrefix: string;
    breezeBillingHintZero: string;
    speakingSpeed: string;
    signInTrialHintPrefix: string;
    signInTrialHintStrong: string;
    insufficientHint: (needed: number, balance: number) => string;
    addCredits: string;
    outputHint: string;
    synthesizing: string;
    signInToGenerate: string;
    generatePro: (credits: number) => string;
    generateFree: string;
    emptyPlayerTitle: string;
    emptyPlayerDesc: string;
    voiceLibrary: string;
    filterAll: string;
    filterEn: string;
    filterZh: string;
    tabFreeVoices: string;
    tabProVoices: string;
    noVoicesMatch: string;
    stopPreview: string;
    playPreview: string;
    topUpLink: string;
    errors: {
      emptyText: string;
      overLimit: (maxChars: string, tierLabel: string) => string;
      turnstileRequired: string;
      generateFailed: string;
      networkError: string;
    };
    audioTags: Record<string, string>;
  };
  player: {
    generatedAudio: string;
    cacheHitBadge: string;
    freeLabel: string;
    creditsLabel: (n: number) => string;
    downloadMp3: string;
  };
  ad: {
    advertisement: string;
    removeAds: string;
    placeholderTitle: (type: "banner" | "sidebar") => string;
    placeholderHintPrefix: string;
    placeholderHintSuffix: string;
  };
  turnstile: {
    devHintPrefix: string;
    devHintSuffix: string;
  };
  pricing: {
    title: string;
    subtitlePrefix: string;
    subtitleStrong: string;
    subtitleSuffix: string;
    checkoutSuccessTitle: string;
    checkoutSuccessDesc: (balance: number) => string;
    checkoutCanceled: string;
    freePlan: {
      name: string;
      badge: string;
      tagline: string;
      priceDisplay: string;
      cycle: string;
      creditsChip: string;
      features: string[];
      ctaGuest: string;
      ctaCurrent: string;
      ctaProUser: string;
    };
    plans: Record<
      "credits_500" | "credits_2000" | "pro_monthly",
      {
        name: string;
        badge?: string;
        tagline: string;
        cycle: string;
        creditsSuffix: string;
        features: string[];
        ctaBuy: string;
      }
    >;
    ctaSignInPurchase: string;
    ctaRedirecting: string;
    billingTitle: string;
    billingCards: {
      cjkTitle: string;
      cjkDesc: string;
      latinTitle: string;
      latinDesc: string;
      formulaTitle: string;
      formulaDesc: string;
    };
    compareTitle: string;
    compareHeaders: {
      capability: string;
      free: string;
      pro: string;
    };
    compareRows: Array<{ feature: string; free: string; pro: string }>;
  };
  history: {
    loading: string;
    signInTitle: string;
    signInDesc: string;
    signInBtn: string;
    title: string;
    subtitle: string;
    creditsRemaining: string;
    refresh: string;
    tabGenerations: string;
    tabLedger: string;
    emptyTitle: string;
    emptyDesc: string;
    openStudio: string;
    cacheHitBadge: string;
    failedRefunded: string;
    freeLabel: string;
    creditsUnit: string;
    charsUnit: string;
    emptyLedger: string;
    ledgerHeaders: {
      type: string;
      amount: string;
      reference: string;
      date: string;
    };
    txTypes: Record<string, string>;
  };
}

export const DICTIONARIES: Record<Locale, Dictionary> = {
  zh: {
    previewBanner: {
      badge: "GitHub Pages 静态预览模式",
      desc: "当前为前端交互演示模式。完整后端合成（Google Cloud TTS、BreezeBlue API、Cloudflare D1、Stripe 与 R2）请在",
      vercelLink: "Cloudflare Workers 部署体验",
    },
    nav: {
      studio: "语音工作室",
      pricing: "套餐与定价",
      history: "历史记录",
      credits: "积分",
      freeBadge: "免费版",
      proBadge: "专业版",
      freeTrialHint: "注册即领 100 免费积分",
      signInGoogle: "Google 登录",
      signOut: "退出",
      switchLangTitle: "切换为 English",
    },
    footer: {
      by: "作者",
      license: "Apache-2.0 开源协议",
      studio: "语音工作室",
      pricing: "套餐与定价",
      history: "历史记录",
    },
    studio: {
      title: "双引擎 AI 语音合成工作室",
      subtitle:
        "免费层由 Google Cloud Neural2 驱动，零成本快速生成清晰人声；专业层接入 BreezeBlue 情感引擎，支持 Voice Design 提示词与音频标签。",
      freeChip: "免费层：Google TTS（500 字）",
      proChip: "专业层：BreezeBlue（5,000 字）",
      leadBannerTitle: "免费引流体验包：注册即送 100 限定 Pro 积分",
      leadBannerDesc:
        "无需绑定信用卡，Google 一键登录即可免费试听并生成 BreezeBlue 高表现力情感语音（约 500 中文或 1,000 英文字符）。",
      leadBannerCta: "免费领取 100 积分",
      leadBannerPricing: "查看免费套餐",
      enginePro: "BreezeBlue 专业版",
      engineFree: "Google Cloud 免费版",
      useSample: "填入示例",
      clear: "清空",
      audioTagsLabel: "情感音频标签：",
      instructionsLabel: "Voice Design / 语音表演指令（可选）",
      instructionsPlaceholder:
        "例如：温暖沉稳的纪录片旁白风格，语速适中，在最后一句前略作停顿...",
      placeholderPro:
        "输入或粘贴中文、英文或中英混合文案，可点击上方按钮插入 [laughs]、[whispers] 等音频标签...",
      placeholderFree: "输入或粘贴最多 500 个中英文字符，即刻免费合成清晰语音...",
      charsLabel: "字符",
      unitsFormula: (cjk, other, units) =>
        `（${cjk} CJK×2 + ${other}×1 = ${units} 计费单位）`,
      freeCostLabel: "0 积分 · 免费层",
      proCostLabel: (credits) => `预计消耗 ${credits} 积分`,
      breezeBillingHintPrefix:
        "BreezeBlue 加权计费：中日韩字符 = 2 单位，英文/数字/符号 = 1 单位，每 10 单位向上取整计 1 积分。命中缓存的重复文本消耗 ",
      breezeBillingHintZero: "0 积分",
      speakingSpeed: "语速调节",
      signInTrialHintPrefix: "使用 Google 登录即可获赠 ",
      signInTrialHintStrong: "100 限定 Pro 体验积分",
      insufficientHint: (needed, balance) =>
        `本次需要 ${needed} 积分（当前余额 ${balance} 积分）。`,
      addCredits: "前往充值",
      outputHint: "输出格式：MP3 · Cloudflare R2 全球 CDN 加速",
      synthesizing: "语音合成中...",
      signInToGenerate: "登录并领取 100 免费积分",
      generatePro: (credits) => `立即合成（${credits} 积分）`,
      generateFree: "免费生成语音",
      emptyPlayerTitle: "生成的 MP3 音频播放器将显示在此处",
      emptyPlayerDesc:
        "支持可视化波形进度拖拽、倍速播放以及一键下载 MP3 文件。",
      voiceLibrary: "音色库",
      filterAll: "全部",
      filterEn: "英文",
      filterZh: "中文",
      tabFreeVoices: "免费音色",
      tabProVoices: "专业音色",
      noVoicesMatch: "当前语言筛选条件下暂无音色。",
      stopPreview: "停止试听",
      playPreview: "试听音色",
      topUpLink: "前往购买 Pro 积分 →",
      errors: {
        emptyText: "请输入要转换的文本内容。",
        overLimit: (maxChars, tierLabel) =>
          `文本超出 ${tierLabel} 单次上限（最多 ${maxChars} 字符）。`,
        turnstileRequired: "请先完成下方的 Turnstile 人机验证。",
        generateFailed: "语音合成失败，请稍后重试。",
        networkError: "请求语音服务时发生网络错误。",
      },
      audioTags: {
        "[laughs]": "笑声 [laughs]",
        "[whispers]": "耳语 [whispers]",
        "[sighs]": "叹气 [sighs]",
        "[chuckles]": "轻笑 [chuckles]",
        "[excited]": "兴奋 [excited]",
        "[pause]": "停顿 [pause]",
      },
    },
    player: {
      generatedAudio: "已生成音频",
      cacheHitBadge: "CDN 缓存命中 · 0 积分",
      freeLabel: "免费",
      creditsLabel: (n) => `${n} 积分`,
      downloadMp3: "下载 MP3",
    },
    ad: {
      advertisement: "广告赞助",
      removeAds: "升级 Pro 去广告",
      placeholderTitle: (type) =>
        `Google AdSense 合规展示位（${type === "banner" ? "自适应横幅" : "侧边栏矩形"}）`,
      placeholderHintPrefix: "配置环境变量 ",
      placeholderHintSuffix: " 即可向免费层访客展示正式广告。",
    },
    turnstile: {
      devHintPrefix: "生产环境已启用 Turnstile 反机器人验证（配置 ",
      devHintSuffix: " 生效）。",
    },
    pricing: {
      title: "透明的双引擎套餐与定价",
      subtitlePrefix:
        "先用免费引流套餐零门槛体验，注册即赠 ",
      subtitleStrong: "100 限定 Pro 积分",
      subtitleSuffix:
        "；用量增长后随时按需购买永不过期的积分包，或订阅无广告 Pro Studio。",
      checkoutSuccessTitle: "支付成功！",
      checkoutSuccessDesc: (balance) =>
        `Stripe Webhook 正在将积分自动入账。当前可用余额：${balance} 积分。`,
      checkoutCanceled: "您已取消本次结账，未产生任何扣费。",
      freePlan: {
        name: "Free 免费引流版",
        badge: "新人专享",
        tagline: "零门槛体验双引擎语音合成，登录即领限定 Pro 试用积分。",
        priceDisplay: "$0",
        cycle: "永久免费",
        creditsChip: "赠送 100 限定 Pro 积分",
        features: [
          "注册即领 100 限定 BreezeBlue Pro 体验积分",
          "约 500 中文字符或 1,000 英文字符高表现力体验",
          "Google Cloud TTS 免费语音（500 字符/次）",
          "7 天 Cloudflare R2 缓存与波形播放器下载",
          "无需信用卡，含合规 AdSense 广告支持",
        ],
        ctaGuest: "免费领取 100 积分",
        ctaCurrent: "当前套餐 · 前往工作室",
        ctaProUser: "已包含在 Pro 权益中",
      },
      plans: {
        credits_500: {
          name: "Starter 轻量积分包",
          tagline: "按量付费，无周期扣费压力，适合轻量创作与测试。",
          cycle: "一次性购买",
          creditsSuffix: "积分",
          features: [
            "500 BreezeBlue 高表现力 Pro 积分",
            "约 5,000 英文字符或 2,500 中文字符",
            "支持音频标签与 Voice Design 指令提示",
            "30 天 R2 音频历史记录留存",
            "积分永久有效、永不过期",
          ],
          ctaBuy: "购买 500 积分",
        },
        pro_monthly: {
          name: "Pro Studio 月度订阅",
          badge: "最受欢迎",
          tagline: "100% 无广告专业工作台，每月自动续充 BreezeBlue 积分。",
          cycle: "/ 月",
          creditsSuffix: "积分 / 月",
          features: [
            "每月自动发放 1,500 Pro 积分",
            "全站 100% 无广告纯净体验",
            "完整 BreezeBlue Voice Design 与音频标签",
            "单次最高支持 5,000 字符合成",
            "30 天高速 CDN 缓存与完整历史回放",
          ],
          ctaBuy: "订阅 Pro Studio",
        },
        credits_2000: {
          name: "Creator 创作者大包",
          badge: "超值推荐",
          tagline: "适合播客、短视频配音与长文旁白的高性价比积分包。",
          cycle: "一次性购买",
          creditsSuffix: "积分",
          features: [
            "2,000 BreezeBlue 高表现力 Pro 积分",
            "约 20,000 英文字符或 10,000 中文字符",
            "单次最高支持 5,000 字符长文本合成",
            "相同文本缓存命中 0 积分秒出音频",
            "积分永久有效、永不过期",
          ],
          ctaBuy: "购买 2,000 积分",
        },
      },
      ctaSignInPurchase: "登录并购买",
      ctaRedirecting: "正在跳转 Stripe...",
      billingTitle: "BreezeBlue 加权积分计算规则",
      billingCards: {
        cjkTitle: "中日韩字符 = 2 单位",
        cjkDesc: "汉字、日文假名与韩文谚文每个字符计 2 个计费单位。",
        latinTitle: "英文与符号 = 1 单位",
        latinDesc: "拉丁字母、数字、空格、标点及 Emoji 每个计 1 个计费单位。",
        formulaTitle: "积分 = ceil(总单位 / 10)",
        formulaDesc:
          "命中 Redis/R2 缓存免扣积分；若上游 API 合成失败，系统通过数据库事务自动全额退还。",
      },
      compareTitle: "免费版 vs. 专业版能力对比",
      compareHeaders: {
        capability: "核心能力",
        free: "免费引流版 (Free)",
        pro: "专业版 (Pro)",
      },
      compareRows: [
        {
          feature: "语音合成引擎",
          free: "Google Cloud TTS（Standard / Neural2）+ 100 积分 BreezeBlue 体验",
          pro: "BreezeBlue Expressive v2 + Google Cloud 双引擎全开",
        },
        {
          feature: "单次最大字符数",
          free: "免费语音 500 字符（试用积分支持长文本）",
          pro: "5,000 字符 / 次",
        },
        {
          feature: "Voice Design 与音频标签",
          free: "可用赠送的 100 限定积分免费体验",
          pro: "完整指令控制 + [laughs] / [whispers] / [sighs]",
        },
        {
          feature: "广告展示",
          free: "含合规 Google AdSense 广告位",
          pro: "Pro 订阅享 100% 无广告纯净工作台",
        },
        {
          feature: "CDN 音频缓存留存",
          free: "7 天（Cloudflare R2 + Upstash Redis）",
          pro: "30 天 + 云端历史记录随时回放与下载",
        },
        {
          feature: "限流与反滥用策略",
          free: "Turnstile 人机验证 + 匿名 3次/分、10次/天",
          pro: "免 Turnstile · 分布式并发优先队列",
        },
      ],
    },
    history: {
      loading: "正在加载你的音频历史记录...",
      signInTitle: "登录即可查看云端音频历史",
      signInDesc:
        "使用 Google 登录后即送 100 限定 Pro 积分，并可随时回放或重新下载 Cloudflare R2 中的历史合成音频与积分流水。",
      signInBtn: "Google 登录并领取 100 积分",
      title: "合成历史与积分账本",
      subtitle: "随时回放或下载存储在 Cloudflare R2 中的音频，并查看每一笔原子积分变动。",
      creditsRemaining: "剩余积分",
      refresh: "刷新",
      tabGenerations: "音频记录",
      tabLedger: "积分账本",
      emptyTitle: "暂无语音合成记录",
      emptyDesc: "前往语音工作室生成你的第一段音频吧。",
      openStudio: "进入语音工作室",
      cacheHitBadge: "缓存命中 · 0 积分",
      failedRefunded: "失败（已自动退款）",
      freeLabel: "免费",
      creditsUnit: "积分",
      charsUnit: "字符",
      emptyLedger: "暂无积分变动记录。",
      ledgerHeaders: {
        type: "类型",
        amount: "变动积分",
        reference: "关联单号",
        date: "时间",
      },
      txTypes: {
        signup_bonus: "注册赠礼",
        purchase: "积分购买",
        usage: "语音消耗",
        refund: "失败退款",
      },
    },
  },
  en: {
    previewBanner: {
      badge: "GitHub Pages Static UI Preview",
      desc: "Interactive demo mode active. Full backend synthesis (Google Cloud TTS, BreezeBlue API, Cloudflare D1, Stripe & R2) runs when deployed on",
      vercelLink: "Cloudflare Workers",
    },
    nav: {
      studio: "Studio",
      pricing: "Pricing",
      history: "History",
      credits: "credits",
      freeBadge: "Free",
      proBadge: "Pro",
      freeTrialHint: "Claim 100 free credits",
      signInGoogle: "Sign in with Google",
      signOut: "Sign out",
      switchLangTitle: "切换为简体中文",
    },
    footer: {
      by: "by",
      license: "Apache-2.0 License",
      studio: "Studio",
      pricing: "Pricing",
      history: "History",
    },
    studio: {
      title: "Dual-Engine Voice Studio",
      subtitle:
        "Generate crisp free speech with Google Cloud Neural2, or switch to BreezeBlue Pro for studio-grade expressive voices, Voice Design prompting, and Audio Tags.",
      freeChip: "Free: Google TTS (500 chars)",
      proChip: "Pro: BreezeBlue (5,000 chars)",
      leadBannerTitle: "Free Starter Plan: Claim 100 Limited Pro Credits",
      leadBannerDesc:
        "No credit card required. Sign in with Google to try BreezeBlue expressive voices & Audio Tags for free (~1,000 Latin or ~500 CJK chars).",
      leadBannerCta: "Claim 100 Free Credits",
      leadBannerPricing: "View Free Plan",
      enginePro: "BreezeBlue Pro",
      engineFree: "Google Cloud Free",
      useSample: "Use sample",
      clear: "Clear",
      audioTagsLabel: "Audio Tags:",
      instructionsLabel: "Voice Design / Delivery Instruction (optional)",
      instructionsPlaceholder:
        "e.g., Warm documentary narrator, measured cadence, slight smile on the closing line...",
      placeholderPro:
        "Write or paste your script in English, Chinese, or mixed languages. Try inserting audio tags like [laughs] or [whispers]...",
      placeholderFree:
        "Write or paste up to 500 characters in English or Chinese...",
      charsLabel: "chars",
      unitsFormula: (cjk, other, units) =>
        `(${cjk} CJK×2 + ${other}×1 = ${units} units)`,
      freeCostLabel: "0 credits · Free Tier",
      proCostLabel: (credits) => `${credits} credits est.`,
      breezeBillingHintPrefix:
        "BreezeBlue billing: CJK = 2 units, Latin/symbols = 1 unit, 1 credit = 10 units (rounded up). Identical cached generations cost ",
      breezeBillingHintZero: "0 credits",
      speakingSpeed: "Speaking Speed",
      signInTrialHintPrefix: "Sign in with Google to claim ",
      signInTrialHintStrong: "100 free limited Pro credits",
      insufficientHint: (needed, balance) =>
        `Need ${needed} credits (you have ${balance}).`,
      addCredits: "Add credits",
      outputHint: "Output format: MP3 · Delivered via Cloudflare R2 CDN",
      synthesizing: "Synthesizing...",
      signInToGenerate: "Sign in for 100 Free Credits",
      generatePro: (credits) => `Generate (${credits} cr)`,
      generateFree: "Generate Free Audio",
      emptyPlayerTitle: "Your synthesized MP3 player will appear here",
      emptyPlayerDesc:
        "Includes interactive waveform scrubbing, playback speed control, and instant MP3 download.",
      voiceLibrary: "Voice Library",
      filterAll: "All",
      filterEn: "English",
      filterZh: "Chinese",
      tabFreeVoices: "Free Voices",
      tabProVoices: "Pro Voices",
      noVoicesMatch: "No voices match the current language filter.",
      stopPreview: "Stop preview",
      playPreview: "Play voice preview",
      topUpLink: "Top up Pro credits →",
      errors: {
        emptyText: "Please enter text to synthesize.",
        overLimit: (maxChars, tierLabel) =>
          `Text exceeds the ${maxChars}-character limit for ${tierLabel}.`,
        turnstileRequired:
          "Please complete the Turnstile verification check first.",
        generateFailed: "Failed to generate audio.",
        networkError: "Network error while contacting the synthesis server.",
      },
      audioTags: {
        "[laughs]": "[laughs]",
        "[whispers]": "[whispers]",
        "[sighs]": "[sighs]",
        "[chuckles]": "[chuckles]",
        "[excited]": "[excited]",
        "[pause]": "[pause]",
      },
    },
    player: {
      generatedAudio: "Generated Audio",
      cacheHitBadge: "CDN Cache · 0 credits",
      freeLabel: "Free",
      creditsLabel: (n) => `${n} credits`,
      downloadMp3: "MP3",
    },
    ad: {
      advertisement: "Advertisement",
      removeAds: "Remove ads with Pro",
      placeholderTitle: (type) =>
        `Google AdSense Compliant Display Slot (${type === "banner" ? "Responsive Banner" : "Sidebar Rectangle"})`,
      placeholderHintPrefix: "Configure ",
      placeholderHintSuffix: " to serve live ads for free-tier traffic.",
    },
    turnstile: {
      devHintPrefix: "Turnstile protection active in production (set ",
      devHintSuffix: ").",
    },
    pricing: {
      title: "Transparent Dual-Engine Pricing",
      subtitlePrefix: "Start free with Google Cloud voices and claim ",
      subtitleStrong: "100 limited Pro trial credits",
      subtitleSuffix:
        " on signup—then scale with non-expiring credit packs or an ad-free Pro Studio subscription.",
      checkoutSuccessTitle: "Payment confirmed!",
      checkoutSuccessDesc: (balance) =>
        `Your Pro credits are being added via Stripe webhook. Current balance: ${balance} credits.`,
      checkoutCanceled: "Checkout was canceled. No charges were made.",
      freePlan: {
        name: "Free Starter",
        badge: "Free Trial",
        tagline:
          "Zero-friction entry tier with limited Pro credits to test expressive voices.",
        priceDisplay: "$0",
        cycle: "forever",
        creditsChip: "100 limited Pro credits",
        features: [
          "100 free limited BreezeBlue Pro credits on signup",
          "~1,000 Latin chars or ~500 CJK chars expressive trial",
          "Google Cloud TTS Standard & Neural2 (500 chars/req)",
          "7-day Cloudflare R2 cache & waveform MP3 download",
          "No credit card required · Ad-supported workspace",
        ],
        ctaGuest: "Claim 100 Free Credits",
        ctaCurrent: "Current Plan · Open Studio",
        ctaProUser: "Included in Pro",
      },
      plans: {
        credits_500: {
          name: "Starter Pack",
          tagline: "Pay-as-you-go Pro credits with no recurring commitment.",
          cycle: "one-time",
          creditsSuffix: "credits",
          features: [
            "500 BreezeBlue Expressive credits",
            "~5,000 Latin chars or ~2,500 CJK chars",
            "Audio Tags & Voice Design prompting",
            "30-day R2 audio history retention",
            "Credits never expire",
          ],
          ctaBuy: "Buy 500 Credits",
        },
        pro_monthly: {
          name: "Pro Studio",
          badge: "Most Popular",
          tagline: "Ad-free studio workspace with monthly BreezeBlue credits.",
          cycle: "/ month",
          creditsSuffix: "credits / mo",
          features: [
            "1,500 Pro credits refilled every month",
            "100% Ad-free workspace experience",
            "Full BreezeBlue Voice Design & Audio Tags",
            "Up to 5,000 characters per request",
            "30-day cached CDN audio & full history",
          ],
          ctaBuy: "Subscribe to Pro Studio",
        },
        credits_2000: {
          name: "Creator Pack",
          badge: "Best Value",
          tagline:
            "Best value credit top-up for podcasts, videos, and narration.",
          cycle: "one-time",
          creditsSuffix: "credits",
          features: [
            "2,000 BreezeBlue Expressive credits",
            "~20,000 Latin chars or ~10,000 CJK chars",
            "Up to 5,000 characters per synthesis",
            "Instant zero-credit repeat cache hits",
            "Credits never expire",
          ],
          ctaBuy: "Buy 2,000 Credits",
        },
      },
      ctaSignInPurchase: "Sign in & Purchase",
      ctaRedirecting: "Redirecting to Stripe...",
      billingTitle: "How BreezeBlue Weighted Credits Work",
      billingCards: {
        cjkTitle: "CJK Characters = 2 units",
        cjkDesc:
          "Han ideographs (Chinese), Hiragana/Katakana, and Hangul count as 2 billable units each.",
        latinTitle: "Latin & Symbols = 1 unit",
        latinDesc:
          "English letters, digits, spaces, punctuation, and emoji count as 1 billable unit each.",
        formulaTitle: "credits = ceil(units / 10)",
        formulaDesc:
          "Zero credits charged on CDN cache hits, and automatic atomic refunds if an upstream job ever fails.",
      },
      compareTitle: "Free Tier vs. Pro Tier Comparison",
      compareHeaders: {
        capability: "Capability",
        free: "Free Starter",
        pro: "Pro Tier",
      },
      compareRows: [
        {
          feature: "Synthesis Engine",
          free: "Google Cloud TTS (Standard & Neural2) + 100-credit BreezeBlue trial",
          pro: "BreezeBlue Expressive v2 + Google Cloud",
        },
        {
          feature: "Max Characters per Request",
          free: "500 characters (free voices)",
          pro: "5,000 characters",
        },
        {
          feature: "Voice Design & Audio Tags",
          free: "Included with 100 free trial credits",
          pro: "Full instructions + [laughs], [whispers], [sighs]",
        },
        {
          feature: "Advertising Experience",
          free: "Ad-supported (Google AdSense)",
          pro: "100% Ad-Free Studio (with Pro subscription)",
        },
        {
          feature: "CDN Audio Cache Retention",
          free: "7 days (Cloudflare R2 + Redis)",
          pro: "30 days + full cloud history replay",
        },
        {
          feature: "Rate Limits & Anti-Bot",
          free: "Turnstile + 3/min, 10/day anonymous",
          pro: "No Turnstile · Priority concurrency queue",
        },
      ],
    },
    history: {
      loading: "Loading your audio archive...",
      signInTitle: "Sign in to view your Audio History",
      signInDesc:
        "Sign in with Google to claim 100 free Pro trial credits, replay past Cloudflare R2 generations, and track every credit transaction.",
      signInBtn: "Sign in & Claim 100 Free Credits",
      title: "Generation History & Ledger",
      subtitle:
        "Replay or download your past Cloudflare R2 generations and inspect atomic credit activity.",
      creditsRemaining: "credits remaining",
      refresh: "Refresh",
      tabGenerations: "Audio Generations",
      tabLedger: "Credit Ledger",
      emptyTitle: "No audio generations yet",
      emptyDesc: "Head to the studio to synthesize your first track.",
      openStudio: "Open Voice Studio",
      cacheHitBadge: "Cache Hit · 0 cr",
      failedRefunded: "Failed (Refunded)",
      freeLabel: "Free",
      creditsUnit: "credits",
      charsUnit: "chars",
      emptyLedger: "No credit ledger entries recorded yet.",
      ledgerHeaders: {
        type: "Type",
        amount: "Amount",
        reference: "Reference",
        date: "Date",
      },
      txTypes: {
        signup_bonus: "Signup Bonus",
        purchase: "Purchase",
        usage: "Usage",
        refund: "Refund",
      },
    },
  },
};
