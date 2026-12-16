"use client";

import Link from "next/link";
import { ArrowRight, Globe2, Mic2, Shield } from "lucide-react";
import { useLanguage } from "./LanguageProvider";

const FAQ_ITEMS = {
  zh: [
    {
      q: "免费版支持哪些语音模型？单次可以转换多少字？",
      a: "免费版提供两个 0 积分档位：免费基础版使用 Google Cloud Chirp 3: HD 与 Neural2 自然高清音色（单次最高 500 字）；免费海量版使用 Google Cloud WaveNet / Standard 与开源 Kokoro TTS（单次最高 800 字），满足日常口播与长文本朗读。",
    },
    {
      q: "注册送的 100 体验积分怎么用？",
      a: "支持邮箱验证码、Google 或 GitHub 免费注册，注册成功自动入账 100 限定体验积分（无需绑卡），可直接体验小米 MiMo-V2.5-TTS（含「文字捏声」Voice Design）和 BreezeBlue v2 情感角色音色，同时将每日免费合成额度提升至 30 次。",
    },
    {
      q: "生成语音需要手动选语言吗？支持中英混排吗？",
      a: "不需要繁琐的语言下拉框。免费模型内置实时语种识别，输入中/英/日/韩/欧文时会自动推荐并支持一键切换同风格音色（例如 Chirp 3 HD 跨语种同名声线）；收费模型 MiMo-V2.5 与 BreezeBlue v2 原生支持中英混读。",
    },
    {
      q: "生成的 MP3 文件在云端保存多久？",
      a: "免费及匿名用户的音频在云端保存 1 天（24 小时）后自动清理；付费用户（月度会员或已购积分包）的音频保存 30 天（1 个月），可在历史记录页随时回放与下载。",
    },
  ],
  en: [
    {
      q: "Which AI voice models are available for free, and what are the character limits?",
      a: "Free users get two 0-credit tiers: Free Basic powered by Google Cloud Chirp 3: HD & Neural2 lifelike voices (up to 500 characters/request), and Free Massive powered by Google Cloud WaveNet / Standard & Open-Source Kokoro TTS (up to 800 characters/request) for long-form reading.",
    },
    {
      q: "What can I do with the 100 free signup trial credits?",
      a: "Sign up free via email verification code, Google, or GitHub (no credit card required) to claim 100 trial credits for Xiaomi MiMo-V2.5-TTS (including custom Voice Design) and BreezeBlue v2 expressive characters with Audio Tags like (laughs) and (whispers).",
    },
    {
      q: "Do I need to manually choose an input language?",
      a: "No extra language selector is required. VoxoraTTS automatically detects Chinese, English, Japanese, Korean, and European text and suggests a one-click style-matched voice (including matching Chirp 3: HD personas across languages). MiMo-V2.5 and BreezeBlue v2 handle mixed-language scripts natively.",
    },
    {
      q: "How long are generated MP3 files kept in cloud storage?",
      a: "Free and anonymous generations are kept in cloud storage for 1 day (24 hours) before automatic cleanup, while Paid users retain cloud history and downloads for 30 days (1 month).",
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
        ? "免费高清 + 海量长文（0 积分）"
        : "Free HD & High-Volume Tiers (0 Credits)",
      desc: isZh
        ? "免费基础版接入 Google Cloud Chirp 3: HD 与 Neural2（500 字/次），音质自然贴近真人；免费海量版接入 WaveNet / 开源 Kokoro TTS（800 字/次），适合文章与课件朗读。"
        : "Free Basic delivers Google Cloud Chirp 3: HD and Neural2 (500 chars/req), while Free Massive unlocks WaveNet and Open-Source Kokoro TTS (800 chars/req) for articles and study notes.",
    },
    {
      index: "02",
      icon: Globe2,
      iconBg: "bg-amber-700/12 text-amber-800",
      title: isZh
        ? "100+ 多语种音色与情感表达"
        : "100+ Multilingual Voices & Expressive Controls",
      desc: isZh
        ? "覆盖普通话、台湾国语、粤语、美/英/澳式英语、日韩法德西多语种，支持自动识语种一键切换；收费版支持小米 MiMo-V2.5 文字捏声与 BreezeBlue v2 音频标签。"
        : "Covers Mandarin, Cantonese, Taiwanese, US/UK/AU English, Japanese, Korean, French, German, and Spanish with auto language detection—plus MiMo-V2.5 Voice Design & BreezeBlue v2 Audio Tags.",
    },
    {
      index: "03",
      icon: Shield,
      iconBg: "bg-[#eef1ee] text-[#1c2624]",
      title: isZh
        ? "透明计费、失败自动退款与云端留存"
        : "Transparent Credits, Auto-Refunds & Cloud Storage",
      desc: isZh
        ? "相同文案命中缓存 0 积分秒出；付费任务若上游失败将自动全额退还积分。免费音频保留 1 天，付费用户保留 30 天随时回放与下载。"
        : "Repeat cache hits cost 0 credits, and failed paid jobs trigger automatic full credit refunds. Free audio is retained for 1 day; Paid accounts keep cloud history for 30 days.",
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
                : "Built for Natural Multilingual AI Voice Generation"}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#55615e]">
              {isZh
                ? "VoxoraTTS 将免费高清合成、长文本海量朗读与专业级情感语音整合于同一工作台，提供低延迟语音合成与即点即下的 MP3 配音体验。"
                : "VoxoraTTS unifies lifelike free voices, high-volume long-text reading, and expressive studio characters in one clean workspace with fast synthesis and instant MP3 downloads."}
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
