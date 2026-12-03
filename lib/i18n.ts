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
    blog: string;
    pricing: string;
    history: string;
    credits: string;
    freeBadge: string;
    proBadge: string;
    freeTrialHint: string;
    signInGoogle: string;
    registerBtn: string;
    signOut: string;
    switchLangTitle: string;
  };
  footer: {
    by: string;
    license: string;
    studio: string;
    blog: string;
    pricing: string;
    history: string;
    privacy: string;
    terms: string;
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
      desc: "当前为前端交互演示模式。完整在线语音合成、登录与 MP3 导出请直接访问正式站",
      vercelLink: "voxoratts.com",
    },
    nav: {
      studio: "语音工作室",
      blog: "TTS 博客",
      pricing: "套餐与定价",
      history: "历史记录",
      credits: "积分",
      freeBadge: "免费版",
      proBadge: "收费版",
      freeTrialHint: "注册即领 100 免费积分",
      signInGoogle: "登录",
      registerBtn: "免费注册",
      signOut: "退出",
      switchLangTitle: "切换为 English",
    },
    footer: {
      by: "作者",
      license: "Apache-2.0 开源协议",
      studio: "语音工作室",
      blog: "TTS 博客",
      pricing: "套餐与定价",
      history: "历史记录",
      privacy: "隐私政策",
      terms: "用户协议",
    },
    studio: {
      title: "AI 语音合成工作室",
      subtitle:
        "免费版提供基础高清（Google Chirp 3 HD / Neural2，500 字）与海量兜底（WaveNet / 开源 TTS，800 字）；收费版提供小米 MiMo-V2.5-TTS 与 BreezeBlue v2 情感模型。",
      freeChip: "免费：Chirp 3 HD / WaveNet / 开源 TTS（500–800 字）",
      proChip: "收费：MiMo-V2.5-TTS / BreezeBlue v2（5,000 字）",
      leadBannerTitle: "免费注册即领 100 限定收费积分",
      leadBannerDesc:
        "支持邮箱注册或 Google 登录，无需绑卡即可体验收费模型 MiMo-V2.5-TTS 与 BreezeBlue v2（约 500 中文或 1,000 英文字符），并提升每日免费额度至 30 次。",
      leadBannerCta: "免费注册领 100 积分",
      leadBannerPricing: "查看免费套餐",
      enginePro: "收费 · BreezeBlue v2",
      engineFree: "免费 · Chirp 3 HD / Neural2",
      useSample: "填入示例",
      clear: "清空",
      audioTagsLabel: "情感音频标签：",
      instructionsLabel: "Voice Design / 风格与语气指令（可选）",
      instructionsPlaceholder:
        "例如：温暖沉稳的纪录片旁白风格，语速适中；或使用 MiMo 文字捏声描述人设...",
      placeholderPro:
        "输入或粘贴中文、英文或中英混合文案，支持风格指令与情感表达...",
      placeholderFree:
        "输入或粘贴中英文文案（基础版 500 字 / 海量版 800 字），通过人机验证即可免费合成...",
      charsLabel: "字符",
      unitsFormula: (cjk, other, units) =>
        `（${cjk} CJK×2 + ${other}×1 = ${units} 计费单位）`,
      freeCostLabel: "0 积分 · 免费模型",
      proCostLabel: (credits) => `预计消耗 ${credits} 积分`,
      breezeBillingHintPrefix:
        "收费模型（MiMo-V2.5-TTS / BreezeBlue v2）加权计费：中日韩字符 = 2 单位，英文/数字/符号 = 1 单位，每 10 单位向上取整计 1 积分。命中缓存消耗 ",
      breezeBillingHintZero: "0 积分",
      speakingSpeed: "语速调节",
      signInTrialHintPrefix: "免费注册或登录后即赠 ",
      signInTrialHintStrong: "100 限定收费体验积分",
      insufficientHint: (needed, balance) =>
        `本次需要 ${needed} 积分（当前余额 ${balance} 积分）。`,
      addCredits: "前往充值",
      outputHint: "输出格式：MP3 · 高品质 24 kHz 即时下载",
      synthesizing: "语音合成中...",
      signInToGenerate: "免费注册 / 登录（赠 100 积分）",
      generatePro: (credits) => `立即合成（${credits} 积分）`,
      generateFree: "免费生成语音",
      emptyPlayerTitle: "生成的 MP3 音频播放器将显示在此处",
      emptyPlayerDesc:
        "支持可视化波形进度拖拽、倍速播放以及一键下载 MP3 文件。",
      voiceLibrary: "音色库",
      filterAll: "全部",
      filterEn: "英文",
      filterZh: "中文",
      tabFreeVoices: "免费·Google",
      tabProVoices: "收费·Breeze",
      noVoicesMatch: "当前语言筛选条件下暂无音色。",
      stopPreview: "停止试听",
      playPreview: "试听音色",
      topUpLink: "前往购买收费积分 →",
      errors: {
        emptyText: "请输入要转换的文本内容。",
        overLimit: (maxChars, tierLabel) =>
          `文本超出 ${tierLabel} 单次上限（最多 ${maxChars} 字符）。`,
        turnstileRequired: "请先完成下方的人机安全验证。",
        generateFailed: "语音合成失败，请稍后重试。",
        networkError: "请求语音服务时发生网络错误。",
      },
      audioTags: {
        "(laughs)": "笑声 (laughs)",
        "(chuckles)": "轻笑 (chuckles)",
        "(sighs)": "叹气 (sighs)",
        "(gasps)": "惊呼 (gasps)",
        "(whispers)": "耳语 (whispers)",
        "(pause)": "停顿 (pause)",
        "[笑]": "[笑]",
        "[轻笑]": "[轻笑]",
        "[叹气]": "[叹气]",
        "[惊呼]": "[惊呼]",
        "[清嗓子]": "[清嗓子]",
        "[咳嗽]": "[咳嗽]",
      },
    },
    player: {
      generatedAudio: "已生成音频",
      cacheHitBadge: "极速缓存命中 · 0 积分",
      freeLabel: "免费",
      creditsLabel: (n) => `${n} 积分`,
      downloadMp3: "下载 MP3",
    },
    ad: {
      advertisement: "广告赞助",
      removeAds: "升级收费版去广告",
      placeholderTitle: (type) =>
        `Google AdSense 合规展示位（${type === "banner" ? "自适应横幅" : "侧边栏矩形"}）`,
      placeholderHintPrefix: "配置环境变量 ",
      placeholderHintSuffix: " 即可向免费访客展示正式广告。",
    },
    turnstile: {
      devHintPrefix: "免费模式与注册均受人机安全校验保护（生产环境配置 ",
      devHintSuffix: " 生效）。",
    },
    pricing: {
      title: "透明的免费与收费套餐",
      subtitlePrefix:
        "先用免费套餐零门槛体验，注册即赠 ",
      subtitleStrong: "100 限定收费积分",
      subtitleSuffix:
        "；用量增长后随时按需购买永不过期的积分包，或订阅无广告收费会员。",
      checkoutSuccessTitle: "支付成功！",
      checkoutSuccessDesc: (balance) =>
        `支付已确认，积分正在自动入账。当前可用余额：${balance} 积分。`,
      checkoutCanceled: "您已取消本次结账，未产生任何扣费。",
      freePlan: {
        name: "免费套餐",
        badge: "新人专享",
        tagline: "免费使用 Google Cloud 语音模型，注册再领限定收费体验积分。",
        priceDisplay: "$0",
        cycle: "永久免费",
        creditsChip: "赠送 100 限定积分",
        features: [
          "免费模型：Google Cloud Chirp 3 HD / Neural2 / WaveNet",
          "注册即领 100 限定积分，免费试用 MiMo-V2.5 与 BreezeBlue v2",
          "智能人机安全校验 + 公平频控保护",
          "1 天（24 小时）云端结果保存与 MP3 下载",
          "无需信用卡，含合规广告支持",
        ],
        ctaGuest: "免费注册领 100 积分",
        ctaCurrent: "当前套餐 · 前往工作室",
        ctaProUser: "已包含在收费会员权益中",
      },
      plans: {
        credits_500: {
          name: "轻量积分包",
          tagline: "按量收费，无周期扣费压力，适合轻量创作与测试。",
          cycle: "一次性购买",
          creditsSuffix: "积分",
          features: [
            "500 收费模型（MiMo-V2.5 / BreezeBlue v2）积分",
            "约 5,000 英文字符或 2,500 中文字符",
            "支持音频标签与 Voice Design 指令提示",
            "30 天（1 个月）云端音频历史记录留存",
            "积分永久有效、永不过期",
          ],
          ctaBuy: "购买 500 积分",
        },
        pro_monthly: {
          name: "月度收费会员",
          badge: "最受欢迎",
          tagline: "100% 无广告专业工作台，每月自动续充收费模型积分。",
          cycle: "/ 月",
          creditsSuffix: "积分 / 月",
          features: [
            "每月自动发放 1,500 收费模型积分",
            "全站 100% 无广告纯净体验",
            "完整 MiMo-V2.5 & BreezeBlue v2 情感指令与音频标签",
            "单次最高支持 5,000 字符合成",
            "30 天（1 个月）云端保存与完整历史回放",
          ],
          ctaBuy: "订阅月度会员",
        },
        credits_2000: {
          name: "创作者大包",
          badge: "超值推荐",
          tagline: "适合播客、短视频配音与长文旁白的高性价比积分包。",
          cycle: "一次性购买",
          creditsSuffix: "积分",
          features: [
            "2,000 收费模型（MiMo-V2.5 / BreezeBlue v2）积分",
            "约 20,000 英文字符或 10,000 中文字符",
            "单次最高支持 5,000 字符长文本合成",
            "30 天（1 个月）云端音频保存 · 缓存命中 0 积分",
            "积分永久有效、永不过期",
          ],
          ctaBuy: "购买 2,000 积分",
        },
      },
      ctaSignInPurchase: "注册 / 登录并购买",
      ctaRedirecting: "正在跳转结账页面...",
      billingTitle: "收费模型（MiMo-V2.5 / BreezeBlue v2）积分计算规则",
      billingCards: {
        cjkTitle: "中日韩字符 = 2 单位",
        cjkDesc: "汉字、日文假名与韩文谚文每个字符计 2 个计费单位。",
        latinTitle: "英文与符号 = 1 单位",
        latinDesc: "拉丁字母、数字、空格、标点及 Emoji 每个计 1 个计费单位。",
        formulaTitle: "积分 = ceil(总单位 / 10)",
        formulaDesc:
          "命中缓存免扣积分；若合成失败，系统自动全额退还本次积分。",
      },
      compareTitle: "免费版 vs. 收费版能力对比",
      compareHeaders: {
        capability: "核心能力",
        free: "免费版",
        pro: "收费版",
      },
      compareRows: [
        {
          feature: "语音模型",
          free: "Chirp 3 HD / Neural2 + WaveNet / 开源 TTS（注册赠 100 试用积分）",
          pro: "MiMo-V2.5-TTS / BreezeBlue v2 + 全部免费模型",
        },
        {
          feature: "单次最大字符数",
          free: "基础版 500 字 / 海量版 800 字",
          pro: "5,000 字符 / 次",
        },
        {
          feature: "Voice Design 与音频标签",
          free: "可用赠送的 100 限定积分免费体验",
          pro: "完整指令控制 + (laughs) / [笑] / [叹气]",
        },
        {
          feature: "广告展示",
          free: "含合规广告展示位",
          pro: "收费订阅享 100% 无广告纯净工作台",
        },
        {
          feature: "云端音频留存时长",
          free: "仅保留 1 天（24 小时后自动清理）",
          pro: "保留 30 天（1 个月）随时回放与下载",
        },
        {
          feature: "安全校验与配额",
          free: "人机验证 + 匿名 10次/天（注册后 30次/天）",
          pro: "免人机验证 · 优先并发队列",
        },
      ],
    },
    history: {
      loading: "正在加载你的音频历史记录...",
      signInTitle: "登录即可查看云端音频历史",
      signInDesc:
        "注册或登录后即送 100 限定收费体验积分，并可随时回放或重新下载云端历史合成音频与积分流水。",
      signInBtn: "登录并领取 100 积分",
      title: "合成历史与积分账本",
      subtitle: "随时回放或下载云端保存的历史音频，并查看每一笔积分变动明细。",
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
      desc: "Interactive demo mode active. For full live AI voice synthesis, sign-in, and MP3 downloads, open the live site at",
      vercelLink: "voxoratts.com",
    },
    nav: {
      studio: "Studio",
      blog: "Blog",
      pricing: "Pricing",
      history: "History",
      credits: "credits",
      freeBadge: "Free",
      proBadge: "Paid",
      freeTrialHint: "Claim 100 free credits",
      signInGoogle: "Sign In",
      registerBtn: "Free Register",
      signOut: "Sign out",
      switchLangTitle: "切换为简体中文",
    },
    footer: {
      by: "by",
      license: "Apache-2.0 License",
      studio: "Studio",
      blog: "Blog",
      pricing: "Pricing",
      history: "History",
      privacy: "Privacy",
      terms: "Terms",
    },
    studio: {
      title: "AI Voice Studio",
      subtitle:
        "Free tier offers Free Basic (Google Chirp 3 HD / Neural2, 500 chars) and Free Massive (WaveNet / Open-Source TTS, 800 chars). Paid tier offers Xiaomi MiMo-V2.5-TTS & BreezeBlue v2.",
      freeChip: "Free: Chirp 3 HD / WaveNet / Open-Source (500–800 chars)",
      proChip: "Paid: MiMo-V2.5-TTS / BreezeBlue v2 (5,000 chars)",
      leadBannerTitle: "Register Free to Claim 100 Limited Paid Credits",
      leadBannerDesc:
        "Sign up with email or Google—no credit card required—to try MiMo-V2.5-TTS & BreezeBlue v2 (~1,000 Latin or ~500 CJK chars) and raise your free daily quota to 30/day.",
      leadBannerCta: "Register & Claim 100 Credits",
      leadBannerPricing: "View Free Plan",
      enginePro: "Paid · BreezeBlue v2",
      engineFree: "Free · Chirp 3 HD / Neural2",
      useSample: "Use sample",
      clear: "Clear",
      audioTagsLabel: "Audio Tags:",
      instructionsLabel: "Voice Design / Style Instruction (optional)",
      instructionsPlaceholder:
        "e.g., Bright, energetic tone with natural pauses—or describe a custom persona for MiMo Voice Design...",
      placeholderPro:
        "Write or paste your script in English, Chinese, or mixed languages...",
      placeholderFree:
        "Write or paste text (Free Basic: 500 chars / Free Massive: 800 chars · verified free synthesis)...",
      charsLabel: "chars",
      unitsFormula: (cjk, other, units) =>
        `(${cjk} CJK×2 + ${other}×1 = ${units} units)`,
      freeCostLabel: "0 credits · Free Model",
      proCostLabel: (credits) => `${credits} credits est.`,
      breezeBillingHintPrefix:
        "Paid models (MiMo-V2.5-TTS / BreezeBlue v2) billing: CJK = 2 units, Latin/symbols = 1 unit, 1 credit = 10 units (rounded up). Cached hits cost ",
      breezeBillingHintZero: "0 credits",
      speakingSpeed: "Speaking Speed",
      signInTrialHintPrefix: "Register or sign in to claim ",
      signInTrialHintStrong: "100 free limited trial credits",
      insufficientHint: (needed, balance) =>
        `Need ${needed} credits (you have ${balance}).`,
      addCredits: "Add credits",
      outputHint: "Output format: MP3 · 24 kHz instant download",
      synthesizing: "Synthesizing...",
      signInToGenerate: "Register / Sign In (100 Free Credits)",
      generatePro: (credits) => `Generate (${credits} cr)`,
      generateFree: "Generate Free Audio",
      emptyPlayerTitle: "Your synthesized MP3 player will appear here",
      emptyPlayerDesc:
        "Includes interactive waveform scrubbing, playback speed control, and instant MP3 download.",
      voiceLibrary: "Voice Library",
      filterAll: "All",
      filterEn: "English",
      filterZh: "Chinese",
      tabFreeVoices: "Free·Google",
      tabProVoices: "Paid·Breeze",
      noVoicesMatch: "No voices match the current language filter.",
      stopPreview: "Stop preview",
      playPreview: "Play voice preview",
      topUpLink: "Top up Paid credits →",
      errors: {
        emptyText: "Please enter text to synthesize.",
        overLimit: (maxChars, tierLabel) =>
          `Text exceeds the ${maxChars}-character limit for ${tierLabel}.`,
        turnstileRequired:
          "Please complete the human verification check first.",
        generateFailed: "Failed to generate audio.",
        networkError: "Network error while contacting the synthesis server.",
      },
      audioTags: {
        "(laughs)": "(laughs)",
        "(chuckles)": "(chuckles)",
        "(sighs)": "(sighs)",
        "(gasps)": "(gasps)",
        "(whispers)": "(whispers)",
        "(pause)": "(pause)",
        "[笑]": "[笑] Laughs",
        "[轻笑]": "[轻笑] Chuckles",
        "[叹气]": "[叹气] Sighs",
        "[惊呼]": "[惊呼] Gasps",
        "[清嗓子]": "[清嗓子] Clears throat",
        "[咳嗽]": "[咳嗽] Coughs",
      },
    },
    player: {
      generatedAudio: "Generated Audio",
      cacheHitBadge: "Instant Cache · 0 credits",
      freeLabel: "Free",
      creditsLabel: (n) => `${n} credits`,
      downloadMp3: "MP3",
    },
    ad: {
      advertisement: "Advertisement",
      removeAds: "Remove ads with Paid Plan",
      placeholderTitle: (type) =>
        `Google AdSense Compliant Display Slot (${type === "banner" ? "Responsive Banner" : "Sidebar Rectangle"})`,
      placeholderHintPrefix: "Configure ",
      placeholderHintSuffix: " to serve live ads for free traffic.",
    },
    turnstile: {
      devHintPrefix: "Free mode & signup are protected by human verification (set ",
      devHintSuffix: " in production).",
    },
    pricing: {
      title: "Simple Free & Paid Pricing",
      subtitlePrefix: "Start free and claim ",
      subtitleStrong: "100 limited paid trial credits",
      subtitleSuffix:
        " on signup—then scale with non-expiring credit packs or an ad-free monthly subscription.",
      checkoutSuccessTitle: "Payment confirmed!",
      checkoutSuccessDesc: (balance) =>
        `Your credits are being added automatically. Current balance: ${balance} credits.`,
      checkoutCanceled: "Checkout was canceled. No charges were made.",
      freePlan: {
        name: "Free Plan",
        badge: "Free Trial",
        tagline:
          "Free Google Cloud speech models plus 100 limited credits to try paid expressive voices.",
        priceDisplay: "$0",
        cycle: "forever",
        creditsChip: "100 limited trial credits",
        features: [
          "Free models: Google Cloud Chirp 3 HD / Neural2 / WaveNet",
          "100 free trial credits on signup for MiMo-V2.5 & BreezeBlue v2",
          "Smart human verification + fair-use rate limits",
          "1-day (24h) cloud audio storage & MP3 download",
          "No credit card required · Ad-supported workspace",
        ],
        ctaGuest: "Register & Claim 100 Credits",
        ctaCurrent: "Current Plan · Open Studio",
        ctaProUser: "Included in Paid Plan",
      },
      plans: {
        credits_500: {
          name: "Starter Pack",
          tagline: "Pay-as-you-go paid credits with no recurring commitment.",
          cycle: "one-time",
          creditsSuffix: "credits",
          features: [
            "500 paid voice credits (MiMo-V2.5 / BreezeBlue v2)",
            "~5,000 Latin chars or ~2,500 CJK chars",
            "Audio Tags & Voice Design prompting",
            "30-day (1 month) cloud audio history retention",
            "Credits never expire",
          ],
          ctaBuy: "Buy 500 Credits",
        },
        pro_monthly: {
          name: "Paid Monthly",
          badge: "Most Popular",
          tagline: "100% ad-free studio workspace with monthly paid voice credits.",
          cycle: "/ month",
          creditsSuffix: "credits / mo",
          features: [
            "1,500 paid voice credits refilled monthly",
            "100% Ad-free workspace experience",
            "Full MiMo-V2.5 & BreezeBlue v2 Voice Design & Audio Tags",
            "Up to 5,000 characters per request",
            "30-day (1 month) cloud storage & full history",
          ],
          ctaBuy: "Subscribe Monthly",
        },
        credits_2000: {
          name: "Creator Pack",
          badge: "Best Value",
          tagline:
            "Best value credit top-up for podcasts, videos, and narration.",
          cycle: "one-time",
          creditsSuffix: "credits",
          features: [
            "2,000 paid voice credits (MiMo-V2.5 / BreezeBlue v2)",
            "~20,000 Latin chars or ~10,000 CJK chars",
            "Up to 5,000 characters per synthesis",
            "30-day (1 month) cloud audio retention · 0-credit cache hits",
            "Credits never expire",
          ],
          ctaBuy: "Buy 2,000 Credits",
        },
      },
      ctaSignInPurchase: "Register / Sign In & Buy",
      ctaRedirecting: "Redirecting to checkout...",
      billingTitle: "How Paid Models (MiMo-V2.5 / BreezeBlue v2) Credits Work",
      billingCards: {
        cjkTitle: "CJK Characters = 2 units",
        cjkDesc:
          "Han ideographs (Chinese), Hiragana/Katakana, and Hangul count as 2 billable units each.",
        latinTitle: "Latin & Symbols = 1 unit",
        latinDesc:
          "English letters, digits, spaces, punctuation, and emoji count as 1 billable unit each.",
        formulaTitle: "credits = ceil(units / 10)",
        formulaDesc:
          "Zero credits charged on cache hits, and automatic full refunds if a synthesis job ever fails.",
      },
      compareTitle: "Free vs. Paid Comparison",
      compareHeaders: {
        capability: "Capability",
        free: "Free",
        pro: "Paid",
      },
      compareRows: [
        {
          feature: "Voice Model",
          free: "Chirp 3 HD / Neural2 + WaveNet / Open-Source TTS (+ 100 trial credits)",
          pro: "MiMo-V2.5-TTS / BreezeBlue v2 + all free models",
        },
        {
          feature: "Max Characters per Request",
          free: "500 chars (Basic) / 800 chars (Massive)",
          pro: "5,000 characters",
        },
        {
          feature: "Voice Design & Audio Tags",
          free: "Included with 100 free trial credits",
          pro: "Full instructions + (laughs), (whispers), [叹气]",
        },
        {
          feature: "Advertising Experience",
          free: "Ad-supported workspace",
          pro: "100% Ad-Free Studio (with Monthly subscription)",
        },
        {
          feature: "Cloud Audio Retention",
          free: "1 day only (auto-deleted after 24h)",
          pro: "30 days (1 month) cloud replay & download",
        },
        {
          feature: "Anti-Abuse & Limits",
          free: "Human verification + 10/day anon (30/day registered)",
          pro: "No verification prompt · Priority queue",
        },
      ],
    },
    history: {
      loading: "Loading your audio archive...",
      signInTitle: "Sign in to view your Audio History",
      signInDesc:
        "Register or sign in to claim 100 free trial credits, replay past cloud generations, and track every credit transaction.",
      signInBtn: "Sign in & Claim 100 Free Credits",
      title: "Generation History & Ledger",
      subtitle:
        "Replay or download your past cloud generations and inspect your credit activity.",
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
