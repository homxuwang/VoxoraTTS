"use client";

import Link from "next/link";
import { ArrowRight, CheckCircle2, Globe2, HelpCircle, Mic2, Shield } from "lucide-react";
import { useLanguage } from "./LanguageProvider";

const FAQ_ITEMS = {
  zh: [
    {
      q: "免费版支持哪些语音模型？单次可以转换多少字？",
      a: "免费版提供两个 0 积分档位：免费基础版使用 Google Cloud Chirp 3: HD 与 Neural2 自然高清音色（单次最高 500 字）；免费海量版使用 Google Cloud WaveNet / Standard 与开源 Kokoro TTS（单次最高 1,500 字），满足日常口播与长文本朗读。",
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
      q: "生成的 MP3 文件在 Cloudflare R2 云端保存多久？",
      a: "免费及匿名用户的音频在 Cloudflare R2 保存 1 天（24 小时）后自动清理；付费用户（月度会员或已购积分包）的音频保存 30 天（1 个月），可在历史记录页随时回放与下载。",
    },
  ],
  en: [
    {
      q: "Which AI voice models are available for free, and what are the character limits?",
      a: "Free users get two 0-credit tiers: Free Basic powered by Google Cloud Chirp 3: HD & Neural2 lifelike voices (up to 500 characters/request), and Free Massive powered by Google Cloud WaveNet / Standard & Open-Source Kokoro TTS (up to 1,500 characters/request) for long-form reading.",
    },
    {
      q: "What can I do with the 100 free signup trial credits?",
      a: "Sign up free via email verification code, Google, or GitHub (no credit card required) to claim 100 trial credits for Xiaomi MiMo-V2.5-TTS (including custom Voice Design) and BreezeBlue v2 expressive characters with Audio Tags like [laughs] and [whispers].",
    },
    {
      q: "Do I need to manually choose an input language?",
      a: "No extra language selector is required. VoxoraTTS automatically detects Chinese, English, Japanese, Korean, and European text and suggests a one-click style-matched voice (including matching Chirp 3: HD personas across languages). MiMo-V2.5 and BreezeBlue v2 handle mixed-language scripts natively.",
    },
    {
      q: "How long are generated MP3 files kept in cloud storage?",
      a: "Audio files are delivered via Cloudflare R2 CDN. Free and anonymous generations are retained for 1 day (24 hours) before automatic deletion, while Paid users retain cloud history and downloads for 30 days (1 month).",
    },
  ],
};

export function StudioSeoSection() {
  const { locale } = useLanguage();
  const isZh = locale === "zh";
  const faqs = FAQ_ITEMS[locale];

  return (
    <section
      aria-label={isZh ? "关于 VoxoraTTS 与常见问题" : "About VoxoraTTS & FAQ"}
      className="mx-auto max-w-7xl px-4 pb-8 pt-6 sm:px-6 lg:px-8"
    >
      <div className="border-t border-stone-200/80 pt-10">
        <div className="max-w-3xl">
          <h2 className="text-xl font-bold tracking-tight text-stone-950 sm:text-2xl">
            {isZh
              ? "为什么选择 VoxoraTTS 在线 AI 配音工作室"
              : "Built for Natural Multilingual AI Voice Generation"}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-stone-600">
            {isZh
              ? "VoxoraTTS 将免费高清合成、长文本海量兜底与专业级情感语音整合于同一工作台，依托 Cloudflare 全球边缘网络（Workers + D1 + R2 + KV）实现低延迟合成与高速 MP3 分发。"
              : "VoxoraTTS unifies lifelike free voices, high-volume long-text reading, and expressive studio characters on Cloudflare's global edge network (Workers, D1, R2, and KV) with instant MP3 delivery."}
          </p>
        </div>

        {/* Feature & Model Capability Cards (Crawlable Summary for SEO & GEO) */}
        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
          <article className="rounded-2xl border border-stone-200/90 bg-white p-5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-teal-800">
              <Mic2 className="h-4 w-4" />
            </div>
            <h3 className="mt-3 text-sm font-semibold text-stone-950">
              {isZh
                ? "免费高清 + 海量长文（0 积分）"
                : "Free HD & High-Volume Tiers (0 Credits)"}
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-stone-600">
              {isZh
                ? "免费基础版接入 Google Cloud Chirp 3: HD 与 Neural2（500 字/次），音质自然贴近真人；免费海量版接入 WaveNet / 开源 Kokoro TTS（1,500 字/次），适合文章与课件朗读。"
                : "Free Basic delivers Google Cloud Chirp 3: HD and Neural2 (500 chars/req), while Free Massive unlocks WaveNet and Open-Source Kokoro TTS (1,500 chars/req) for articles and study notes."}
            </p>
          </article>

          <article className="rounded-2xl border border-stone-200/90 bg-white p-5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-800">
              <Globe2 className="h-4 w-4" />
            </div>
            <h3 className="mt-3 text-sm font-semibold text-stone-950">
              {isZh
                ? "85+ 多语种音色与情感表达"
                : "85+ Multilingual Voices & Expressive Controls"}
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-stone-600">
              {isZh
                ? "覆盖普通话、台湾国语、粤语、美/英/澳式英语、日韩法德西多语种，支持自动识语种一键切换；收费版支持小米 MiMo-V2.5 文字捏声与 BreezeBlue v2 音频标签。"
                : "Covers Mandarin, Cantonese, Taiwanese, US/UK/AU English, Japanese, Korean, French, German, and Spanish with auto language detection—plus MiMo-V2.5 Voice Design & BreezeBlue v2 Audio Tags."}
            </p>
          </article>

          <article className="rounded-2xl border border-stone-200/90 bg-white p-5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-stone-100 text-stone-800">
              <Shield className="h-4 w-4" />
            </div>
            <h3 className="mt-3 text-sm font-semibold text-stone-950">
              {isZh
                ? "透明计费、失败自动退款与云端留存"
                : "Transparent Credits, Auto-Refunds & R2 Retention"}
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-stone-600">
              {isZh
                ? "相同文案命中边缘缓存 0 积分秒出；付费任务若上游失败通过 D1 事务自动全额退还。免费音频保留 1 天，付费用户保留 30 天随时回放与下载。"
                : "Repeat cache hits cost 0 credits, and failed paid jobs trigger atomic D1 credit refunds. Free audio stays in R2 for 1 day; Paid accounts keep cloud history for 30 days."}
            </p>
          </article>
        </div>

        {/* Structured FAQ Block (Matches JSON-LD FAQPage Schema) */}
        <div className="mt-10 rounded-2xl border border-stone-200/90 bg-white p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="flex items-center gap-2 text-lg font-bold tracking-tight text-stone-950">
              <HelpCircle className="h-4 w-4 text-teal-800" />
              {isZh ? "常见问题（FAQ）" : "Frequently Asked Questions"}
            </h2>
            <Link
              href="/pricing"
              className="inline-flex items-center gap-1 text-xs font-semibold text-teal-800 hover:text-teal-950"
            >
              {isZh ? "查看完整套餐与计费对比" : "View full pricing & comparison"}
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <dl className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-2">
            {faqs.map((item) => (
              <div
                key={item.q}
                className="rounded-xl border border-stone-100 bg-stone-50/70 p-4"
              >
                <dt className="flex items-start gap-2 text-sm font-semibold text-stone-950">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" />
                  <span>{item.q}</span>
                </dt>
                <dd className="mt-2 pl-6 text-xs leading-relaxed text-stone-600">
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
