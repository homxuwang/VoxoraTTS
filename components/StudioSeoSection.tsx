"use client";

import Link from "next/link";
import { ArrowRight, Globe2, Mic2, Shield } from "lucide-react";
import { useLanguage } from "./LanguageProvider";

const FAQ_ITEMS = {
  zh: [
    {
      q: "哪些模型免费？字数上限、输出格式和登录要求分别是什么？",
      a: "浏览器本地离线版完全免登录、0 积分、无服务端次数限制：Supertonic 3（99M ONNX，31 语种，单次最高 3,000 字，44.1 kHz WAV，首次缓存约 398 MB）与 Kokoro-82M（82M ONNX，8 款美/英音，单次最高 3,000 字，24 kHz WAV，首次缓存约 92 MB）。云端免费 Google TTS 同样 0 积分（24 kHz MP3，每日 30 次），需免费注册/登录：Chirp 3: HD 与 Neural2（500 字/次）、WaveNet / Standard（800 字/次）。收费模型小米 MiMo-V2.5-TTS（5,000 字）与 BreezeBlue v2（1,000 字）需登录，新注册赠 100 试用积分。",
    },
    {
      q: "注册送的 100 体验积分怎么用？",
      a: "通过邮箱验证码、Google 或 GitHub 免费注册后，即可解锁云端 Google Cloud TTS（0 积分，每日 30 次），并自动获得 100 限定体验积分（无需绑卡）试用小米 MiMo-V2.5-TTS（9 个官方音色 + 文字捏声 Voice Design）及 BreezeBlue v2 情感音频标签（支持 [笑]、[叹气]、(laughs)、(whispers) 等）。",
    },
    {
      q: "合成语音需要手动选语言吗？支持哪些语种？",
      a: "不需要繁琐的语言下拉框。浏览器本地 Supertonic 3 单个模型支持 31 种语言（韩语、日语、英语、法/德/西/葡/意/俄/阿/印/越等）；云端音色覆盖普通话、台湾国语、粤语、美/英/澳式英语、韩语（合计 14 款免费音色）、日语（合计 7 款免费音色）及欧语等 15+ 语种，支持自动识语种与一键切换匹配声线。",
    },
    {
      q: "生成的 MP3 / WAV 音频会上传或保留多久？",
      a: "浏览器本地 Supertonic 3 与 Kokoro-82M 生成的 WAV 音频完全在本机推理，不上传服务器。云端免费账号生成的 MP3 保留 1 天（24 小时）后自动清理；付费用户（月度会员或已购积分包）保留 30 天（1 个月），可在历史记录页随时回放与下载。",
    },
  ],
  en: [
    {
      q: "Which AI voice models are free, what are their limits, and which require login?",
      a: "Browser-local offline models require NO login, cost 0 credits, and have no daily server cap: Supertonic 3 (99M ONNX, 31 languages, 44.1 kHz WAV, up to 3,000 chars, ~398 MB one-time cache) and Kokoro-82M (82M ONNX, 8 US/UK English voices, 24 kHz WAV, up to 3,000 chars, ~92 MB one-time cache). Cloud Google TTS also costs 0 credits (30/day, 24 kHz MP3) and requires a free account: Chirp 3: HD & Neural2 (up to 500 chars) and WaveNet/Standard (up to 800 chars). Paid models MiMo-V2.5-TTS (up to 5,000 chars) and BreezeBlue v2 (up to 1,000 chars) require an account and include 100 free signup trial credits.",
    },
    {
      q: "What can I do with the 100 free signup trial credits?",
      a: "Sign up free via email OTP, Google, or GitHub (no credit card required) to unlock cloud Google Cloud TTS (30/day, 0 credits) plus 100 trial credits for Xiaomi MiMo-V2.5-TTS (9 official voices plus custom Voice Design) and BreezeBlue v2 expressive characters supporting inline Audio Tags like (laughs), (whispers), (sighs), and Chinese [笑]/[叹气].",
    },
    {
      q: "Do I need to manually select an input language? Which languages are supported?",
      a: "No manual language dropdown is required. Supertonic 3 runs 31 languages locally in your browser (including Korean, Japanese, English, French, German, Spanish, Portuguese, Italian, Russian, Arabic, Hindi, and Vietnamese), while cloud voices cover 15+ languages including Mandarin, Taiwanese Mandarin, Cantonese, Korean (14 total voices), Japanese (7 total voices), English, and European languages with automatic detection and one-click voice matching.",
    },
    {
      q: "How long are generated MP3 and WAV files retained?",
      a: "Browser-local Supertonic 3 and Kokoro-82M WAV files are generated directly on your device with zero server upload. Cloud MP3 generations for Free accounts are retained for 1 day (24 hours) before automatic cleanup, while Paid users (credit packs or monthly plan) retain cloud history and downloads for 30 days (1 month).",
    },
  ],
};

export function StudioSeoSection() {
  const { locale, hrefFor } = useLanguage();
  const isZh = locale === "zh";
  const faqs = FAQ_ITEMS[locale];

  const capabilities = [
    {
      index: "01",
      icon: Mic2,
      iconBg: "bg-[#0e1b1a] text-teal-300",
      title: isZh
        ? "免登录本地离线（最高 3,000 字 WAV）"
        : "No-Login Browser-Local Offline (3,000 Chars WAV)",
      desc: isZh
        ? "Supertonic 3（99M ONNX，31 语种，44.1 kHz WAV，约 398 MB 缓存）与 Kokoro-82M（8 款英音，24 kHz WAV，约 92 MB 缓存）直接在浏览器本地推理，免登录、0 积分、零上传。"
        : "Run Supertonic 3 (99M ONNX, 31 languages, 44.1 kHz WAV, ~398 MB cache) and Kokoro-82M (8 US/UK voices, 24 kHz WAV, ~92 MB cache) right in your browser—no login, 0 credits, zero upload.",
    },
    {
      index: "02",
      icon: Globe2,
      iconBg: "bg-amber-700/12 text-amber-800",
      title: isZh
        ? "免费云端高清 & 情感大模型（MP3）"
        : "Free Cloud HD & Expressive Models (MP3)",
      desc: isZh
        ? "免费注册/登录后享 0 积分 Google Chirp 3: HD / Neural2（500 字）与 WaveNet / Standard（800 字，每日 30 次 MP3）；收费版支持小米 MiMo-V2.5（5,000 字文字捏声）与 BreezeBlue v2（1,000 字情感标签）。"
        : "Sign in free for 0-credit Google Chirp 3: HD / Neural2 (500 chars) & WaveNet / Standard (800 chars, 30/day MP3)—plus Xiaomi MiMo-V2.5 (5,000 chars Voice Design) & BreezeBlue v2 (1,000 chars Audio Tags).",
    },
    {
      index: "03",
      icon: Shield,
      iconBg: "bg-[#eef1ee] text-[#1c2624]",
      title: isZh
        ? "透明计费、失败自动退款与留存策略"
        : "Transparent Credits, Auto-Refunds & Retention",
      desc: isZh
        ? "相同文案命中缓存 0 积分秒出；付费任务失败自动全额退还积分。本地 WAV 永不上传；云端 MP3 免费账号保留 1 天、付费用户保留 30 天。"
        : "Repeat cache hits cost 0 credits, and failed paid jobs auto-refund in full. Local WAV stays on-device; cloud MP3 is retained 1 day (Free) or 30 days (Paid).",
    },
  ];

  return (
    <section
      aria-label={isZh ? "关于 VoxoraTTS 与常见问题" : "About VoxoraTTS & FAQ"}
      className="mx-auto max-w-7xl px-4 pb-8 pt-8 sm:px-6 lg:px-8"
    >
      <div className="border-t border-[#e3e6e2] pt-12">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <p className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-teal-700">
              {isZh ? "ACOUSTIC ARCHITECTURE" : "ACOUSTIC ARCHITECTURE"}
            </p>
            <h2 className="mt-1.5 text-xl font-bold tracking-[-0.025em] text-[#0e1413] sm:text-2xl">
              {isZh
                ? "为什么选择 VoxoraTTS 在线 AI 配音工作室"
                : "Built for Local & Cloud Multilingual AI Voice Generation"}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#55615e]">
              {isZh
                ? "VoxoraTTS 将免登录浏览器本地离线 TTS（Supertonic 3 / Kokoro-82M）、免费云端 Google 高清声线与专业情感大模型整合在同一工作台，即点即下 MP3 / WAV。"
                : "VoxoraTTS unifies no-login browser-local TTS (Supertonic 3 & Kokoro-82M), free cloud Google HD voices, and expressive studio characters in one clean workspace with instant MP3 / WAV export."}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <Link
              href={hrefFor("/voices")}
              className="group inline-flex shrink-0 items-center gap-1.5 text-xs font-semibold text-teal-800 transition-colors hover:text-[#0e1413]"
            >
              {isZh ? "浏览 100+ 音色库" : "Browse 100+ Voices"}
              <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
            </Link>
            <Link
              href={hrefFor("/models")}
              className="group inline-flex shrink-0 items-center gap-1.5 text-xs font-semibold text-teal-800 transition-colors hover:text-[#0e1413]"
            >
              {isZh ? "探索全部 TTS 模型" : "Explore TTS Models"}
              <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
            </Link>
            <Link
              href={hrefFor("/pricing")}
              className="group inline-flex shrink-0 items-center gap-1.5 text-xs font-semibold text-[#0e1413] transition-colors hover:text-teal-800"
            >
              {isZh ? "查看完整套餐与计费对比" : "View full pricing & comparison"}
              <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
            </Link>
          </div>
        </div>

        {/* Architectural Capability Cards */}
        <div className="mt-7 grid grid-cols-1 gap-4 md:grid-cols-3">
          {capabilities.map((cap) => {
            const Icon = cap.icon;
            return (
              <article
                key={cap.index}
                className="studio-card-interactive rounded-2xl p-6"
              >
                <div className="flex items-center justify-between">
                  <div
                    className={`flex h-9 w-9 items-center justify-center rounded-xl ${cap.iconBg}`}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                  <span className="font-mono text-[11px] font-medium text-[#9aa5a2]">
                    {cap.index}
                  </span>
                </div>
                <h3 className="mt-4 text-[15px] font-semibold tracking-[-0.015em] text-[#0e1413]">
                  {cap.title}
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-[#586461]">
                  {cap.desc}
                </p>
              </article>
            );
          })}
        </div>

        {/* Clean Hairline-Divided FAQ Matrix (Crawlable Summary for SEO & GEO) */}
        <div className="studio-surface mt-10 overflow-hidden rounded-2xl">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e8ebe7] px-6 py-4 sm:px-8">
            <div className="flex items-center gap-2.5">
              <span className="h-2 w-2 rounded-full bg-teal-600" />
              <h2 className="text-base font-bold tracking-[-0.02em] text-[#0e1413]">
                {isZh ? "常见问题（FAQ）" : "Frequently Asked Questions"}
              </h2>
            </div>
            <span className="font-mono text-[11px] text-[#7c8885]">
              01 — 04
            </span>
          </div>

          <dl className="grid grid-cols-1 divide-y divide-[#eaede9] md:grid-cols-2 md:divide-y-0">
            {faqs.map((item, idx) => (
              <div
                key={item.q}
                className={`p-6 sm:p-7 transition-colors hover:bg-[#fafbfa] ${
                  idx % 2 === 1 ? "md:border-l md:border-[#eaede9]" : ""
                } ${idx >= 2 ? "md:border-t md:border-[#eaede9]" : ""}`}
              >
                <dt className="flex items-start gap-3 text-sm font-semibold leading-snug text-[#0e1413]">
                  <span className="mt-0.5 font-mono text-[11px] font-semibold text-teal-700">
                    Q{idx + 1}
                  </span>
                  <span>{item.q}</span>
                </dt>
                <dd className="mt-2.5 pl-7 text-xs leading-relaxed text-[#596562]">
                  {item.a}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  );
}
