/**
 * Cross-border e-commerce short-video dubbing pilot (两周付费试验).
 *
 * Client-safe constants shared by the public landing page (`/dubbing`),
 * the lead API, and the admin pilot tracker (`/admin/dubbing`).
 */

export type DubbingLanguage = "en" | "ja" | "ko";

export const DUBBING_LANGUAGES: readonly DubbingLanguage[] = ["en", "ja", "ko"] as const;

export const DUBBING_LANGUAGE_META: Record<
  DubbingLanguage,
  { label: string; labelZh: string; flag: string; languageCode: string; googleTarget: string }
> = {
  en: { label: "English", labelZh: "英语", flag: "🇺🇸", languageCode: "en-US", googleTarget: "en" },
  ja: { label: "日本語", labelZh: "日语", flag: "🇯🇵", languageCode: "ja-JP", googleTarget: "ja" },
  ko: { label: "한국어", labelZh: "韩语", flag: "🇰🇷", languageCode: "ko-KR", googleTarget: "ko" },
};

/** Pilot offer — keep in one place so landing page, API and admin agree. */
export const DUBBING_PILOT = {
  /** 单套直接付：¥19.9 / 套（三语全含） */
  priceCny: 19.9,
  /** 站内积分抵扣：2,500 积分 / 套（$4.9 Starter 10,000 积分刚好做 4 套） */
  priceCredits: 2500,
  /** 积分抵扣折算记账金额（按 Starter $4.9 ≈ ¥35 / 4 套折算 ≈ ¥8.8） */
  creditOrderBookCny: 8.8,
  /** 首批名额 */
  slots: 5,
  /** 成功标准：3–5 家付费网店 */
  targetPaidShopsMin: 3,
  targetPaidShopsMax: 5,
  /** 试验周期 */
  durationDays: 14,
  /** 单套文案上限（中文字符，约 60 秒短视频） */
  maxScriptChars: 300,
  /** 交付时效（小时） */
  deliveryHours: 48,
  /** 免费修改次数 */
  freeRevisions: 1,
} as const;

export const DUBBING_PACKAGE_INCLUDES: readonly string[] = [
  `1 条 ${DUBBING_PILOT.maxScriptChars} 字以内的中文文案（大概 60 秒短视频）`,
  "英 / 日 / 韩 3 条 MP3 音频，男声女声都能挑",
  "按你的视频秒数控制译文长度和语速，拖进剪映/CapCut 直接对得上画面",
  "译文不是直接机翻，会按当地买家的说话习惯改顺",
  "品牌名、型号、数字、单位会逐条听一遍，读错的地方重调",
  "附送三语文字稿，剪视频加字幕直接复制就行",
  `${DUBBING_PILOT.deliveryHours} 小时内发你，不满意可以免费改 ${DUBBING_PILOT.freeRevisions} 次`,
];

export const DUBBING_VIDEO_DURATIONS: readonly string[] = [
  "15 秒内",
  "15–30 秒",
  "30–60 秒",
  "还没剪好，按正常语速来",
];

export const DUBBING_PLATFORMS: readonly string[] = [
  "Shopify 独立站",
  "TikTok Shop",
  "Amazon",
  "Shopee / Lazada",
  "乐天 / 雅虎购物（日本）",
  "Coupang / Naver（韩国）",
  "其他",
];

export const DUBBING_ORDER_STATUSES = [
  "lead",
  "contacted",
  "sample_sent",
  "paid",
  "in_production",
  "delivered",
  "lost",
] as const;

export type DubbingOrderStatus = (typeof DUBBING_ORDER_STATUSES)[number];

export const DUBBING_STATUS_LABELS: Record<DubbingOrderStatus, string> = {
  lead: "新线索",
  contacted: "已联系",
  sample_sent: "已发试听",
  paid: "已付款",
  in_production: "制作中",
  delivered: "已交付",
  lost: "未成交",
};

/** Statuses that count as a paid (converted) order. */
export const DUBBING_PAID_STATUSES: readonly DubbingOrderStatus[] = [
  "paid",
  "in_production",
  "delivered",
];

export const DUBBING_CONTACT_CHANNELS = ["wechat", "email", "phone", "other"] as const;
export type DubbingContactChannel = (typeof DUBBING_CONTACT_CHANNELS)[number];

export const DUBBING_CONTACT_LABELS: Record<DubbingContactChannel, string> = {
  wechat: "微信",
  email: "邮箱",
  phone: "手机",
  other: "其他",
};

/**
 * Recommended voices per language for e-commerce voice-overs.
 * Google Chirp 3: HD is the default (natural prosody, cheap, Workers-native).
 */
export interface DubbingVoiceChoice {
  id: string;
  label: string;
  gender: "Female" | "Male";
}

export const DUBBING_VOICE_CHOICES: Record<DubbingLanguage, DubbingVoiceChoice[]> = {
  en: [
    { id: "en-US-Chirp3-HD-Aoede", label: "Aoede · 美式女声（Chirp3 HD）", gender: "Female" },
    { id: "en-US-Chirp3-HD-Kore", label: "Kore · 美式女声（Chirp3 HD）", gender: "Female" },
    { id: "en-US-Chirp3-HD-Charon", label: "Charon · 美式男声（Chirp3 HD）", gender: "Male" },
    { id: "en-US-Chirp3-HD-Puck", label: "Puck · 美式男声（Chirp3 HD）", gender: "Male" },
    { id: "Mia", label: "Mia · 女声（MiMo）", gender: "Female" },
    { id: "Milo", label: "Milo · 男声（MiMo）", gender: "Male" },
    { id: "en-GB-Neural2-A", label: "英式女声（Neural2）", gender: "Female" },
    { id: "en-GB-Neural2-B", label: "英式男声（Neural2）", gender: "Male" },
  ],
  ja: [
    { id: "ja-JP-Chirp3-HD-Aoede", label: "Aoede · 日语女声（Chirp3 HD）", gender: "Female" },
    { id: "ja-JP-Chirp3-HD-Charon", label: "Charon · 日语男声（Chirp3 HD）", gender: "Male" },
    { id: "ja-JP-Neural2-B", label: "日语女声（Neural2）", gender: "Female" },
    { id: "ja-JP-Neural2-C", label: "日语男声（Neural2）", gender: "Male" },
  ],
  ko: [
    { id: "ko-KR-Chirp3-HD-Kore", label: "Kore · 韩语女声（Chirp3 HD）", gender: "Female" },
    { id: "ko-KR-Chirp3-HD-Leda", label: "Leda · 韩语女声（Chirp3 HD）", gender: "Female" },
    { id: "ko-KR-Chirp3-HD-Charon", label: "Charon · 韩语男声（Chirp3 HD）", gender: "Male" },
    { id: "ko-KR-Chirp3-HD-Orus", label: "Orus · 韩语男声（Chirp3 HD）", gender: "Male" },
    { id: "ko-KR-Neural2-A", label: "韩语女声（Neural2）", gender: "Female" },
    { id: "ko-KR-Neural2-C", label: "韩语男声（Neural2）", gender: "Male" },
  ],
};

export function getDefaultDubbingVoice(lang: DubbingLanguage): string {
  return DUBBING_VOICE_CHOICES[lang][0].id;
}

export function isAllowedDubbingVoice(lang: DubbingLanguage, voiceId: string): boolean {
  return DUBBING_VOICE_CHOICES[lang].some((v) => v.id === voiceId);
}

/**
 * Real listening samples shown on the landing page. Translations were written
 * and checked by hand (localized phrasing, not literal), which is exactly the
 * quality bar promised to pilot customers.
 */
export interface DubbingSample {
  id: string;
  product: string;
  category: string;
  emoji: string;
  zh: string;
  tracks: Record<DubbingLanguage, { text: string; voiceId: string; reviewNote: string }>;
}

export const DUBBING_SAMPLES: readonly DubbingSample[] = [
  {
    id: "portable-blender",
    product: "便携榨汁杯",
    category: "小家电",
    emoji: "🥤",
    zh: "上班路上也能喝到现榨果汁？这款便携榨汁杯，USB-C 充电，30 秒打出细腻果昔。杯身只有一瓶矿泉水大小，放进包里刚刚好。现在下单，享首发优惠。",
    tracks: {
      en: {
        text: "Fresh juice on your commute? This portable blender charges via USB-C and whips up a smooth smoothie in just 30 seconds. It's about the size of a water bottle, so it slips right into your bag. Order now and grab the launch discount.",
        voiceId: "en-US-Chirp3-HD-Aoede",
        reviewNote: "“果昔”译为 smoothie；“首发优惠”本地化为 launch discount。",
      },
      ja: {
        text: "通勤中でも、搾りたてのジュースを。このポータブルブレンダーは USB-C 充電で、わずか30秒でなめらかなスムージーが完成します。ペットボトルほどのサイズだから、バッグにもすっぽり。今なら発売記念価格でお届けします。",
        voiceId: "ja-JP-Chirp3-HD-Aoede",
        reviewNote: "“矿泉水瓶”改为日本常用的“ペットボトル”；核对“USB-C”读音。",
      },
      ko: {
        text: "출근길에도 갓 만든 주스를 즐겨 보세요. 이 휴대용 블렌더는 USB-C로 충전되고, 단 30초 만에 부드러운 스무디를 만들어 줍니다. 생수병만 한 크기라 가방에 쏙 들어가요. 지금 주문하면 출시 기념 할인을 받을 수 있어요.",
        voiceId: "ko-KR-Chirp3-HD-Kore",
        reviewNote: "口语化“쏙 들어가요”贴近韩国带货语气；核对“30초”数字读法。",
      },
    },
  },
  {
    id: "smart-pet-feeder",
    product: "智能宠物喂食器",
    category: "宠物用品",
    emoji: "🐱",
    zh: "出差也不用担心主子挨饿。这款智能喂食器支持手机 App 定时定量，还能录下你的声音呼唤它吃饭。4 升大容量，一次装满够吃一周。",
    tracks: {
      en: {
        text: "Traveling for work? Your pet won't go hungry. This smart feeder lets you schedule every meal from your phone, and it can even play your recorded voice to call them over. With a 4-liter capacity, one fill lasts a whole week.",
        voiceId: "en-US-Chirp3-HD-Charon",
        reviewNote: "网络用语“主子”意译为 your pet；“4 升”保留公制并核对读音。",
      },
      ja: {
        text: "出張中でも、ペットのごはんはもう心配いりません。このスマート給餌器は、スマホアプリで時間と量を設定でき、あなたの声を録音して呼びかけることもできます。4リットルの大容量で、一度満タンにすれば約1週間もちます。",
        voiceId: "ja-JP-Chirp3-HD-Charon",
        reviewNote: "核对“給餌器（きゅうじき）”读音，避免误读。",
      },
      ko: {
        text: "출장 중에도 우리 아이 밥 걱정은 이제 그만. 이 스마트 급식기는 스마트폰 앱으로 시간과 양을 설정할 수 있고, 내 목소리를 녹음해서 밥 먹으라고 불러 줄 수도 있어요. 4리터 대용량이라 한 번 채우면 일주일 동안 넉넉해요.",
        voiceId: "ko-KR-Chirp3-HD-Charon",
        reviewNote: "“主子”本地化为韩国宠物主常用的“우리 아이”。",
      },
    },
  },
  {
    id: "cooling-arm-sleeves",
    product: "冰丝防晒袖套",
    category: "户外服饰",
    emoji: "☀️",
    zh: "夏天骑车、户外跑步，手臂晒黑怎么办？这款冰丝防晒袖，UPF50+ 防晒，接触皮肤瞬间降温，轻薄透气不闷汗。一双只要一杯咖啡的价格。",
    tracks: {
      en: {
        text: "Cycling or running outdoors all summer? Keep your arms protected. These ice-silk sleeves offer UPF 50+ sun protection and feel instantly cool on your skin. They're light, breathable, and never sticky. A pair costs less than a cup of coffee.",
        voiceId: "en-US-Chirp3-HD-Kore",
        reviewNote: "核对“UPF 50+”读作 U-P-F fifty plus。",
      },
      ja: {
        text: "夏のサイクリングやランニングで、腕の日焼けが気になりませんか？この冷感アームカバーは UPF50+ でしっかり UV カット。肌に触れた瞬間ひんやりして、薄くて通気性も抜群、汗でベタつきません。コーヒー1杯分の価格で手に入ります。",
        voiceId: "ja-JP-Chirp3-HD-Aoede",
        reviewNote: "“防晒袖”采用日本电商通用词“アームカバー”。",
      },
      ko: {
        text: "여름철 자전거나 야외 러닝, 팔이 타는 게 걱정되시나요? 이 냉감 쿨토시는 UPF 50+ 자외선 차단에, 피부에 닿는 순간 시원해져요. 얇고 통기성이 좋아 땀이 차지 않아요. 커피 한 잔 가격으로 만나 보세요.",
        voiceId: "ko-KR-Chirp3-HD-Leda",
        reviewNote: "“防晒袖”采用韩国通用词“쿨토시”。",
      },
    },
  },
];

export function getDubbingSample(id: string): DubbingSample | undefined {
  return DUBBING_SAMPLES.find((s) => s.id === id);
}

/**
 * Concrete Before (raw machine translation) vs After (human-checked dubbing)
 * examples shown on `/dubbing` so visitors immediately see what they're paying for.
 */
export interface DubbingComparisonRow {
  lang: DubbingLanguage;
  zhSnippet: string;
  rawMt: string;
  rawProblem: string;
  reviewed: string;
  reviewedWhy: string;
}

export const DUBBING_BEFORE_AFTER: readonly DubbingComparisonRow[] = [
  {
    lang: "ja",
    zhSnippet: "这款冰丝防晒袖，UPF50+ 防晒，矿泉水瓶大小",
    rawMt: "この氷の絹の日焼け止め袖、UPF50+日焼け止め、ミネラルウォーターのボトルサイズ",
    rawProblem: "「氷の絹の袖」日本人根本不这么说，字数还比中文长 40%，剪不进原视频。",
    reviewed: "この冷感アームカバーは UPF50+ で UV カット。ペットボトルほどのサイズ。",
    reviewedWhy: "换成日本电商搜得到的「冷感アームカバー」「ペットボトル」，压短句长卡进 30 秒。",
  },
  {
    lang: "ko",
    zhSnippet: "出差也不用担心主子挨饿，这款智能喂食器…",
    rawMt: "출장 중에도 주인이 굶주릴까 봐 걱정하지 마세요, 이 지능형 급식기는…",
    rawProblem: "把「主子」直译成了「主人(주인)」，意思完全反了；不懂韩语根本听不出来。",
    reviewed: "출장 중에도 우리 아이 밥 걱정은 이제 그만. 이 스마트 급식기는…",
    reviewedWhy: "改成韩国宠物主常用的「우리 아이」，口吻像真实养宠博主。",
  },
  {
    lang: "en",
    zhSnippet: "现在下单，享首发优惠，一双只要一杯咖啡的价格",
    rawMt: "Place an order now to enjoy the first release discount, a pair only costs a cup of coffee price.",
    rawProblem: "中式直译像群发垃圾广告，前 3 秒容易被划走；UPF50+ 等参数也常读破音。",
    reviewed: "Order now and grab the launch discount — a pair costs less than a cup of coffee.",
    reviewedWhy: "地道带货句式 + 人工听一遍确认数字、品牌名和停顿不破音。",
  },
];
