import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Cpu,
  Globe2,
  HelpCircle,
  Sparkles,
  Volume2,
} from "lucide-react";
import type { Locale } from "@/lib/i18n";
import { getSiteUrl, localizePath, SITE_NAME } from "@/lib/seo";
import {
  ALTERNATIVE_PAGES,
  getLocalizedText,
  getVoicesForLanguagePage,
  getVoicesForModelPage,
  MODEL_LANDING_PAGES,
  VOICE_LANGUAGE_PAGES,
  type AlternativePageConfig,
  type ModelPageConfig,
  type VoiceLanguagePageConfig,
} from "@/lib/seo-pages";
import { PUBLIC_STATIC_VOICES } from "@/lib/tts/voices";
import { HeroVoicePreviewButton } from "./HeroVoicePreviewButton";
import { LocalTtsComparisonCard } from "./LocalTtsComparisonCard";
import { VoiceDirectoryGrid } from "./VoiceDirectoryGrid";

export function VoicesHubView({ locale }: { locale: Locale }) {
  const isZh = locale === "zh";
  const siteUrl = getSiteUrl();
  const pageUrl = `${siteUrl}${localizePath("/voices", locale)}`;

  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: isZh
        ? "VoxoraTTS 100+ 多语种 AI 音色目录"
        : "VoxoraTTS 100+ Multilingual AI Voice Directory",
      url: pageUrl,
      inLanguage: isZh ? "zh-CN" : "en-US",
      description: isZh
        ? "在线试听 VoxoraTTS 100+ 多语种 AI 语音音色：涵盖中文普通话、粤语、台湾国语、美英澳英语、日语、韩语、法德西欧语。"
        : "Browse and preview 100+ multilingual AI voices on VoxoraTTS across Mandarin, Cantonese, Taiwanese Mandarin, US/UK/AU English, Japanese, Korean, French, German, and Spanish.",
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        {
          "@type": "ListItem",
          position: 1,
          name: isZh ? "首页" : "Home",
          item: `${siteUrl}${localizePath("/", locale)}`,
        },
        {
          "@type": "ListItem",
          position: 2,
          name: isZh ? "音色库" : "Voices",
          item: pageUrl,
        },
      ],
    },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <header className="mb-10 border-b border-[#e3e6e2] pb-8">
        <p className="inline-flex items-center gap-1.5 font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-teal-700">
          <Globe2 className="h-3.5 w-3.5" />
          <span>{isZh ? "VOICE DIRECTORY · 100+ VOICES" : "VOICE DIRECTORY · 100+ VOICES"}</span>
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-[-0.03em] text-[#0e1413] sm:text-4xl">
          {isZh
            ? "VoxoraTTS 100+ 多语种 AI 配音音色库"
            : "100+ Multilingual AI Voices — Free & Expressive TTS Directory"}
        </h1>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[#55615e] sm:text-base">
          {isZh
            ? `一站式试听并对比 Google Cloud Chirp 3: HD、Neural2、WaveNet、浏览器本地 Kokoro-82M 与 Supertonic 3、小米 MiMo-V2.5-TTS 及 BreezeBlue v2 超过 ${PUBLIC_STATIC_VOICES.length} 款多语种音色，点击任意音色即可一键进入工作台生成 MP3 / WAV。`
            : `Audition ${PUBLIC_STATIC_VOICES.length}+ multilingual voices across Google Cloud Chirp 3: HD, Neural2, WaveNet, Browser-Local Kokoro-82M & Supertonic 3, Xiaomi MiMo-V2.5-TTS, and BreezeBlue v2—then launch directly into the studio to generate MP3 or 44.1 kHz WAV.`}
        </p>

        {/* Language Hub Chips */}
        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {VOICE_LANGUAGE_PAGES.map((langPage) => {
            const count = getVoicesForLanguagePage(langPage).length;
            return (
              <Link
                key={langPage.slug}
                href={localizePath(`/voices/${langPage.slug}`, locale)}
                className="studio-card-interactive group flex items-center justify-between rounded-xl px-4 py-3"
              >
                <div>
                  <p className="text-xs font-bold text-[#0e1413] group-hover:text-teal-800">
                    {getLocalizedText(langPage.title, locale).split("：")[0].split("—")[0]}
                  </p>
                  <p className="mt-0.5 font-mono text-[11px] text-[#75817e]">
                    {isZh ? `${count} 款可用音色` : `${count} voices available`}
                  </p>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-[#75817e] transition-transform group-hover:translate-x-0.5 group-hover:text-teal-800" />
              </Link>
            );
          })}
        </div>
      </header>

      <VoiceDirectoryGrid
        voices={PUBLIC_STATIC_VOICES}
        locale={locale}
        searchable
        liveScope={{ type: "all" }}
      />
    </div>
  );
}

export function VoiceLanguageLandingView({
  page,
  locale,
}: {
  page: VoiceLanguagePageConfig;
  locale: Locale;
}) {
  const isZh = locale === "zh";
  const siteUrl = getSiteUrl();
  const pageUrl = `${siteUrl}${localizePath(`/voices/${page.slug}`, locale)}`;
  const voices = getVoicesForLanguagePage(page);

  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: getLocalizedText(page.title, locale),
      description: getLocalizedText(page.seoDescription, locale),
      url: pageUrl,
      inLanguage: isZh ? "zh-CN" : "en-US",
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        {
          "@type": "ListItem",
          position: 1,
          name: isZh ? "首页" : "Home",
          item: `${siteUrl}${localizePath("/", locale)}`,
        },
        {
          "@type": "ListItem",
          position: 2,
          name: isZh ? "音色库" : "Voices",
          item: `${siteUrl}${localizePath("/voices", locale)}`,
        },
        {
          "@type": "ListItem",
          position: 3,
          name: getLocalizedText(page.title, locale),
          item: pageUrl,
        },
      ],
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: page.faqs.map((faq) => ({
        "@type": "Question",
        name: getLocalizedText(faq.q, locale),
        acceptedAnswer: {
          "@type": "Answer",
          text: getLocalizedText(faq.a, locale),
        },
      })),
    },
  ];

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <nav
        aria-label="Breadcrumb"
        className="mb-6 flex flex-wrap items-center gap-2 text-xs text-[#697572]"
      >
        <Link href={localizePath("/", locale)} className="hover:text-[#0e1413]">
          {isZh ? "首页" : "Home"}
        </Link>
        <span>/</span>
        <Link
          href={localizePath("/voices", locale)}
          className="hover:text-[#0e1413]"
        >
          {isZh ? "音色库" : "Voices"}
        </Link>
        <span>/</span>
        <span className="text-[#0e1413]">{getLocalizedText(page.title, locale)}</span>
      </nav>

      <header className="mb-8 border-b border-[#e3e6e2] pb-8">
        <p className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-teal-700">
          {getLocalizedText(page.eyebrow, locale)}
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-[-0.03em] text-[#0e1413] sm:text-4xl">
          {getLocalizedText(page.title, locale)}
        </h1>

        {/* Answer-First GEO Summary Block */}
        <div className="studio-surface mt-5 rounded-2xl p-5 sm:p-6">
          <p className="text-sm leading-relaxed text-[#2b3533] sm:text-[15px]">
            {getLocalizedText(page.answerSummary, locale)}
          </p>
          <ul className="mt-4 space-y-2">
            {page.highlights.map((item, idx) => (
              <li
                key={idx}
                className="flex items-start gap-2 text-xs leading-relaxed text-[#4f5b58] sm:text-sm"
              >
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" />
                <span>{getLocalizedText(item, locale)}</span>
              </li>
            ))}
          </ul>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <HeroVoicePreviewButton
              voiceId={page.defaultStudioVoiceId}
              label={isZh ? "1 秒试听推荐音色" : "Hear Sample Voice (1s)"}
              playingLabel={isZh ? "停止试听" : "Stop Sample"}
              loadingLabel={isZh ? "加载试听中..." : "Loading..."}
              placement={`voice_lang_hero:${page.slug}`}
            />
            <Link
              href={localizePath(
                `/#voice=${encodeURIComponent(page.defaultStudioVoiceId)}`,
                locale
              )}
              className="inline-flex items-center gap-2 rounded-xl bg-[#0e1b1a] px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-teal-900 sm:text-sm"
            >
              <Volume2 className="h-4 w-4 text-teal-300" />
              <span>{isZh ? "立即在工作台免费合成" : "Start Synthesizing Free"}</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href={localizePath("/pricing", locale)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#dfe3de] bg-white px-4 py-2.5 text-xs font-semibold text-[#1b2422] transition-colors hover:border-[#c6cdc7]"
            >
              {isZh ? "查看免费额度与定价" : "View Free Limits & Pricing"}
            </Link>
          </div>
        </div>
      </header>

      <section aria-label={isZh ? "可用音色列表" : "Available Voices"}>
        <div className="mb-5 flex items-baseline justify-between">
          <h2 className="text-xl font-bold tracking-[-0.02em] text-[#0e1413]">
            {isZh
              ? `精选音色列表（共 ${voices.length} 款）`
              : `Available Voices (${voices.length})`}
          </h2>
        </div>
        <VoiceDirectoryGrid
          voices={voices}
          locale={locale}
          liveScope={{ type: "language", slug: page.slug }}
        />
      </section>

      {/* FAQs */}
      <section className="mt-12">
        <h2 className="mb-4 flex items-center gap-2 text-xl font-bold tracking-[-0.02em] text-[#0e1413]">
          <HelpCircle className="h-5 w-5 text-teal-700" />
          <span>{isZh ? "常见问题（FAQ）" : "Frequently Asked Questions"}</span>
        </h2>
        <div className="grid gap-4 md:grid-cols-2">
          {page.faqs.map((faq, idx) => (
            <div
              key={idx}
              className="rounded-2xl border border-[#e3e6e2] bg-white p-5"
            >
              <h3 className="text-sm font-semibold text-[#0e1413]">
                {getLocalizedText(faq.q, locale)}
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-[#586461] sm:text-sm">
                {getLocalizedText(faq.a, locale)}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Explore Other Languages */}
      <section className="mt-12 border-t border-[#e3e6e2] pt-8">
        <h2 className="text-sm font-bold text-[#0e1413]">
          {isZh ? "探索其他语种配音" : "Explore More Voice Languages"}
        </h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {VOICE_LANGUAGE_PAGES.filter((p) => p.slug !== page.slug).map((other) => (
            <Link
              key={other.slug}
              href={localizePath(`/voices/${other.slug}`, locale)}
              className="rounded-full border border-[#dfe3de] bg-white px-3.5 py-1.5 text-xs font-medium text-[#3b4744] transition-colors hover:border-teal-700/60 hover:text-teal-800"
            >
              {getLocalizedText(other.title, locale).split("：")[0]}
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}

export function ModelsHubView({ locale }: { locale: Locale }) {
  const isZh = locale === "zh";
  const siteUrl = getSiteUrl();
  const pageUrl = `${siteUrl}${localizePath("/models", locale)}`;

  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: isZh
        ? "VoxoraTTS 支持的 AI 语音合成模型全览"
        : "AI Text-to-Speech Models Supported on VoxoraTTS",
      url: pageUrl,
      inLanguage: isZh ? "zh-CN" : "en-US",
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        {
          "@type": "ListItem",
          position: 1,
          name: isZh ? "首页" : "Home",
          item: `${siteUrl}${localizePath("/", locale)}`,
        },
        {
          "@type": "ListItem",
          position: 2,
          name: isZh ? "TTS 模型" : "TTS Models",
          item: pageUrl,
        },
      ],
    },
  ];

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <header className="mb-10 border-b border-[#e3e6e2] pb-8">
        <p className="inline-flex items-center gap-1.5 font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-teal-700">
          <Cpu className="h-3.5 w-3.5" />
          <span>{isZh ? "MULTI-MODEL TTS ARCHITECTURE" : "MULTI-MODEL TTS ARCHITECTURE"}</span>
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-[-0.03em] text-[#0e1413] sm:text-4xl">
          {isZh
            ? "VoxoraTTS 多模型语音合成中心：免费高清、本地离线与情感模型对比"
            : "TTS Mixed Voice Models Hub: Cloud HD, Browser-Local & Expressive Engines"}
        </h1>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[#55615e] sm:text-base">
          {isZh
            ? "无需配置多个云端账号或 API Key：在一个工作台自由混配 Google Cloud Chirp 3: HD、Neural2、WaveNet、浏览器本地 Kokoro-82M 与 Supertonic 3（31 语种离线）、小米 MiMo-V2.5-TTS 与 BreezeBlue v2。"
            : "Mix and switch multiple AI TTS voice models in one studio with no API keys: free Google Cloud Chirp 3: HD, Neural2, WaveNet, browser-local Kokoro-82M & Supertonic 3 (31 languages), plus Xiaomi MiMo-V2.5-TTS and BreezeBlue v2."}
        </p>
      </header>

      <div className="grid gap-6 md:grid-cols-2">
        {MODEL_LANDING_PAGES.map((model) => {
          const voiceCount = getVoicesForModelPage(model).length;
          return (
            <article
              key={model.slug}
              className="studio-card-interactive flex flex-col justify-between rounded-2xl p-6"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-full border border-teal-200 bg-teal-50 px-3 py-0.5 font-mono text-[11px] font-medium text-teal-900">
                    {getLocalizedText(model.badge, locale)}
                  </span>
                  <span className="font-mono text-[11px] text-[#75817e]">
                    {isZh ? `${voiceCount} 音色 · ${model.maxChars} 字/次` : `${voiceCount} voices · ${model.maxChars} chars`}
                  </span>
                </div>
                <h2 className="mt-3 text-xl font-bold tracking-[-0.02em] text-[#0e1413]">
                  {getLocalizedText(model.title, locale)}
                </h2>
                <p className="mt-2.5 text-sm leading-relaxed text-[#55615e]">
                  {getLocalizedText(model.answerSummary, locale)}
                </p>
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#eaede9] pt-4">
                <Link
                  href={localizePath(`/models/${model.slug}`, locale)}
                  className="group inline-flex items-center gap-1.5 text-sm font-semibold text-teal-800 hover:text-[#0e1413]"
                >
                  <span>{isZh ? "查看模型详解与试听音色" : "View Specs & Voices"}</span>
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </Link>
                <Link
                  href={localizePath(
                    `/#voice=${encodeURIComponent(model.defaultStudioVoiceId)}`,
                    locale
                  )}
                  className="rounded-lg bg-[#0e1b1a] px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-900"
                >
                  {isZh ? "立即试用" : "Try Live"}
                </Link>
              </div>
            </article>
          );
        })}
      </div>

      {/* Alternatives Callout */}
      <section className="mt-12 rounded-2xl border border-[#e3e6e2] bg-white p-6 sm:p-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-teal-700">
              {isZh ? "COMPARISONS & ALTERNATIVES" : "COMPARISONS & ALTERNATIVES"}
            </p>
            <h2 className="mt-1 text-xl font-bold text-[#0e1413]">
              {isZh
                ? "正在从 ElevenLabs 或 Edge-TTS 迁移？"
                : "Comparing VoxoraTTS with ElevenLabs or Edge-TTS?"}
            </h2>
          </div>
          <div className="flex flex-wrap gap-2.5">
            {ALTERNATIVE_PAGES.map((alt) => (
              <Link
                key={alt.slug}
                href={localizePath(`/alternatives/${alt.slug}`, locale)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#dfe3de] bg-[#f8faf8] px-4 py-2 text-xs font-semibold text-[#0e1413] hover:border-teal-700/60 hover:text-teal-800"
              >
                <span>
                  {isZh
                    ? `对比 ${alt.competitorName}`
                    : `vs. ${alt.competitorName}`}
                </span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}

export function ModelLandingView({
  model,
  locale,
}: {
  model: ModelPageConfig;
  locale: Locale;
}) {
  const isZh = locale === "zh";
  const siteUrl = getSiteUrl();
  const pageUrl = `${siteUrl}${localizePath(`/models/${model.slug}`, locale)}`;
  const voices = getVoicesForModelPage(model);

  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "SoftwareApplication",
      name: `${SITE_NAME} — ${getLocalizedText(model.title, locale)}`,
      applicationCategory: "MultimediaApplication",
      operatingSystem: "Web",
      url: pageUrl,
      inLanguage: isZh ? "zh-CN" : "en-US",
      description: getLocalizedText(model.seoDescription, locale),
      offers: {
        "@type": "Offer",
        price: model.pricingTier === "free" ? "0" : "9",
        priceCurrency: "USD",
        availability: "https://schema.org/InStock",
        url: `${siteUrl}${localizePath("/pricing", locale)}`,
      },
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        {
          "@type": "ListItem",
          position: 1,
          name: isZh ? "首页" : "Home",
          item: `${siteUrl}${localizePath("/", locale)}`,
        },
        {
          "@type": "ListItem",
          position: 2,
          name: isZh ? "TTS 模型" : "Models",
          item: `${siteUrl}${localizePath("/models", locale)}`,
        },
        {
          "@type": "ListItem",
          position: 3,
          name: getLocalizedText(model.title, locale),
          item: pageUrl,
        },
      ],
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: model.faqs.map((faq) => ({
        "@type": "Question",
        name: getLocalizedText(faq.q, locale),
        acceptedAnswer: {
          "@type": "Answer",
          text: getLocalizedText(faq.a, locale),
        },
      })),
    },
  ];

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <nav
        aria-label="Breadcrumb"
        className="mb-6 flex flex-wrap items-center gap-2 text-xs text-[#697572]"
      >
        <Link href={localizePath("/", locale)} className="hover:text-[#0e1413]">
          {isZh ? "首页" : "Home"}
        </Link>
        <span>/</span>
        <Link
          href={localizePath("/models", locale)}
          className="hover:text-[#0e1413]"
        >
          {isZh ? "模型中心" : "Models"}
        </Link>
        <span>/</span>
        <span className="text-[#0e1413]">{getLocalizedText(model.title, locale)}</span>
      </nav>

      <header className="mb-10 border-b border-[#e3e6e2] pb-8">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-200 bg-teal-50 px-3 py-1 font-mono text-[11px] font-medium text-teal-900">
          <Sparkles className="h-3.5 w-3.5" />
          {getLocalizedText(model.badge, locale)}
        </span>
        <h1 className="mt-3 text-3xl font-bold tracking-[-0.03em] text-[#0e1413] sm:text-4xl">
          {getLocalizedText(model.title, locale)}
        </h1>

        {/* Answer-First Summary */}
        <div className="studio-surface mt-5 rounded-2xl p-5 sm:p-6">
          <p className="text-sm leading-relaxed text-[#2b3533] sm:text-[15px]">
            {getLocalizedText(model.answerSummary, locale)}
          </p>

          <dl className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {model.specs.map((spec, idx) => (
              <div
                key={idx}
                className="rounded-xl border border-[#e3e6e2] bg-white p-3.5"
              >
                <dt className="font-mono text-[10.5px] uppercase tracking-wider text-[#75817e]">
                  {getLocalizedText(spec.label, locale)}
                </dt>
                <dd className="mt-1 text-xs font-semibold text-[#0e1413] sm:text-[13px]">
                  {getLocalizedText(spec.value, locale)}
                </dd>
              </div>
            ))}
          </dl>

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <HeroVoicePreviewButton
              voiceId={model.defaultStudioVoiceId}
              label={isZh ? "1 秒试听模型音色" : "Hear Model Sample"}
              playingLabel={isZh ? "停止试听" : "Stop Sample"}
              loadingLabel={isZh ? "加载模型试听..." : "Loading sample..."}
              placement={`model_hero:${model.slug}`}
            />
            <Link
              href={localizePath(
                `/#voice=${encodeURIComponent(model.defaultStudioVoiceId)}`,
                locale
              )}
              className="inline-flex items-center gap-2 rounded-xl bg-[#0e1b1a] px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-teal-900 sm:text-sm"
            >
              <Volume2 className="h-4 w-4 text-teal-300" />
              <span>{isZh ? "打开工作台立即试用" : "Launch Model in Studio"}</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href={localizePath("/pricing", locale)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#dfe3de] bg-white px-4 py-2.5 text-xs font-semibold text-[#1b2422] hover:border-[#c6cdc7]"
            >
              {isZh ? "查看积分与免费规则" : "View Credits & Free Plan"}
            </Link>
          </div>
        </div>
      </header>

      {(model.slug === "supertonic-3" || model.slug === "kokoro-tts") && (
        <LocalTtsComparisonCard locale={locale} focusModel={model.slug} />
      )}

      {/* Comparison / Reference Table */}
      <section className="mb-12">
        <h2 className="mb-4 text-xl font-bold tracking-[-0.02em] text-[#0e1413]">
          {isZh ? "核心参数与能力对比" : "Specs & Capability Comparison"}
        </h2>
        <div className="overflow-x-auto rounded-2xl border border-[#e3e6e2] bg-white">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="border-b border-[#e3e6e2] bg-[#f7f9f7] text-[#0e1413]">
              <tr>
                {(isZh
                  ? model.comparisonTable.headers.zh
                  : model.comparisonTable.headers.en
                ).map((header, idx) => (
                  <th key={idx} className="px-4 py-3 font-semibold">
                    {header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eef1ee] text-[#45514e]">
              {model.comparisonTable.rows.map((row, rowIdx) => (
                <tr key={rowIdx} className="hover:bg-[#fafbfa]">
                  {(isZh ? row.zh : row.en).map((cell, cellIdx) => (
                    <td
                      key={cellIdx}
                      className={
                        cellIdx === 0
                          ? "px-4 py-3 font-semibold text-[#0e1413]"
                          : "px-4 py-3"
                      }
                    >
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Use Cases */}
      <section className="mb-12">
        <h2 className="mb-4 text-xl font-bold tracking-[-0.02em] text-[#0e1413]">
          {isZh ? "最佳适用场景" : "Best Use Cases"}
        </h2>
        <div className="grid gap-4 md:grid-cols-2">
          {model.useCases.map((uc, idx) => (
            <div
              key={idx}
              className="rounded-2xl border border-[#e3e6e2] bg-white p-5"
            >
              <h3 className="text-sm font-bold text-[#0e1413]">
                {getLocalizedText(uc.title, locale)}
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-[#55615e] sm:text-sm">
                {getLocalizedText(uc.desc, locale)}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Model Voices */}
      <section className="mb-12">
        <h2 className="mb-4 text-xl font-bold tracking-[-0.02em] text-[#0e1413]">
          {isZh
            ? `该模型内置音色（共 ${voices.length} 款）`
            : `Included Voices (${voices.length})`}
        </h2>
        <VoiceDirectoryGrid
          voices={voices}
          locale={locale}
          liveScope={{ type: "model", slug: model.slug }}
        />
      </section>

      {/* FAQs */}
      <section>
        <h2 className="mb-4 flex items-center gap-2 text-xl font-bold tracking-[-0.02em] text-[#0e1413]">
          <HelpCircle className="h-5 w-5 text-teal-700" />
          <span>{isZh ? "常见问题（FAQ）" : "Frequently Asked Questions"}</span>
        </h2>
        <div className="grid gap-4 md:grid-cols-2">
          {model.faqs.map((faq, idx) => (
            <div
              key={idx}
              className="rounded-2xl border border-[#e3e6e2] bg-white p-5"
            >
              <h3 className="text-sm font-semibold text-[#0e1413]">
                {getLocalizedText(faq.q, locale)}
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-[#586461] sm:text-sm">
                {getLocalizedText(faq.a, locale)}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

export function AlternativeLandingView({
  alt,
  locale,
}: {
  alt: AlternativePageConfig;
  locale: Locale;
}) {
  const isZh = locale === "zh";
  const siteUrl = getSiteUrl();
  const pageUrl = `${siteUrl}${localizePath(`/alternatives/${alt.slug}`, locale)}`;
  const recommendedVoices = alt.recommendedVoiceIds
    .map((id) => PUBLIC_STATIC_VOICES.find((v) => v.id === id))
    .filter((v): v is NonNullable<typeof v> => Boolean(v));

  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "WebPage",
      name: getLocalizedText(alt.title, locale),
      description: getLocalizedText(alt.seoDescription, locale),
      url: pageUrl,
      inLanguage: isZh ? "zh-CN" : "en-US",
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        {
          "@type": "ListItem",
          position: 1,
          name: isZh ? "首页" : "Home",
          item: `${siteUrl}${localizePath("/", locale)}`,
        },
        {
          "@type": "ListItem",
          position: 2,
          name: isZh ? "模型对比" : "Comparisons",
          item: `${siteUrl}${localizePath("/models", locale)}`,
        },
        {
          "@type": "ListItem",
          position: 3,
          name: getLocalizedText(alt.title, locale),
          item: pageUrl,
        },
      ],
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: alt.faqs.map((faq) => ({
        "@type": "Question",
        name: getLocalizedText(faq.q, locale),
        acceptedAnswer: {
          "@type": "Answer",
          text: getLocalizedText(faq.a, locale),
        },
      })),
    },
  ];

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <nav
        aria-label="Breadcrumb"
        className="mb-6 flex flex-wrap items-center gap-2 text-xs text-[#697572]"
      >
        <Link href={localizePath("/", locale)} className="hover:text-[#0e1413]">
          {isZh ? "首页" : "Home"}
        </Link>
        <span>/</span>
        <Link
          href={localizePath("/models", locale)}
          className="hover:text-[#0e1413]"
        >
          {isZh ? "模型对比" : "Models"}
        </Link>
        <span>/</span>
        <span className="text-[#0e1413]">
          {isZh ? `VoxoraTTS vs ${alt.competitorName}` : `VoxoraTTS vs ${alt.competitorName}`}
        </span>
      </nav>

      <header className="mb-10 border-b border-[#e3e6e2] pb-8">
        <p className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-teal-700">
          {isZh
            ? `TTS ALTERNATIVE · VS ${alt.competitorName.toUpperCase()}`
            : `TTS ALTERNATIVE · VS ${alt.competitorName.toUpperCase()}`}
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-[-0.03em] text-[#0e1413] sm:text-4xl">
          {getLocalizedText(alt.title, locale)}
        </h1>

        <div className="studio-surface mt-5 rounded-2xl p-5 sm:p-6">
          <p className="text-sm leading-relaxed text-[#2b3533] sm:text-[15px]">
            {getLocalizedText(alt.answerSummary, locale)}
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link
              href={localizePath("/", locale)}
              className="inline-flex items-center gap-2 rounded-xl bg-[#0e1b1a] px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-teal-900 sm:text-sm"
            >
              <Volume2 className="h-4 w-4 text-teal-300" />
              <span>{isZh ? "立即免费试用 VoxoraTTS" : "Try VoxoraTTS Free Now"}</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href={localizePath("/pricing", locale)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#dfe3de] bg-white px-4 py-2.5 text-xs font-semibold text-[#1b2422] hover:border-[#c6cdc7]"
            >
              {isZh ? "查看价格方案" : "Compare Pricing"}
            </Link>
          </div>
        </div>
      </header>

      {/* Head-to-Head Table */}
      <section className="mb-12">
        <h2 className="mb-4 text-xl font-bold tracking-[-0.02em] text-[#0e1413]">
          {isZh
            ? `VoxoraTTS vs ${alt.competitorName} 核心维度对比`
            : `VoxoraTTS vs ${alt.competitorName}: Feature & Pricing Comparison`}
        </h2>
        <div className="overflow-x-auto rounded-2xl border border-[#e3e6e2] bg-white">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="border-b border-[#e3e6e2] bg-[#f7f9f7] text-[#0e1413]">
              <tr>
                {(isZh
                  ? alt.comparisonTable.headers.zh
                  : alt.comparisonTable.headers.en
                ).map((header, idx) => (
                  <th key={idx} className="px-4 py-3 font-semibold">
                    {header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eef1ee] text-[#45514e]">
              {alt.comparisonTable.rows.map((row, rowIdx) => (
                <tr key={rowIdx} className="hover:bg-[#fafbfa]">
                  {(isZh ? row.zh : row.en).map((cell, cellIdx) => (
                    <td
                      key={cellIdx}
                      className={
                        cellIdx === 0
                          ? "px-4 py-3 font-semibold text-[#0e1413]"
                          : cellIdx === 1
                          ? "px-4 py-3 font-medium text-teal-950"
                          : "px-4 py-3"
                      }
                    >
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Why Switch + Migration Steps */}
      <section className="mb-12 grid gap-6 md:grid-cols-2">
        <div className="space-y-4">
          <h2 className="text-xl font-bold tracking-[-0.02em] text-[#0e1413]">
            {isZh ? "为什么创作者选择切换？" : "Why Creators Switch to VoxoraTTS"}
          </h2>
          {alt.reasons.map((r, idx) => (
            <div
              key={idx}
              className="rounded-2xl border border-[#e3e6e2] bg-white p-5"
            >
              <h3 className="text-sm font-bold text-[#0e1413]">
                {getLocalizedText(r.title, locale)}
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-[#55615e] sm:text-sm">
                {getLocalizedText(r.desc, locale)}
              </p>
            </div>
          ))}
        </div>

        <div className="rounded-2xl border border-[#e3e6e2] bg-white p-6">
          <h2 className="text-xl font-bold tracking-[-0.02em] text-[#0e1413]">
            {isZh ? "3 步平滑上手指南" : "3-Step Quick Start"}
          </h2>
          <ol className="mt-4 space-y-4">
            {alt.migrationSteps.map((step, idx) => (
              <li key={idx} className="flex items-start gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#0e1b1a] font-mono text-xs font-bold text-teal-300">
                  {idx + 1}
                </span>
                <p className="text-xs leading-relaxed text-[#4f5b58] sm:text-sm">
                  {getLocalizedText(step, locale)}
                </p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Recommended Voices */}
      {recommendedVoices.length > 0 && (
        <section className="mb-12">
          <h2 className="mb-4 text-xl font-bold tracking-[-0.02em] text-[#0e1413]">
            {isZh ? "推荐立即试听的代表音色" : "Recommended Starter Voices"}
          </h2>
          <VoiceDirectoryGrid voices={recommendedVoices} locale={locale} />
        </section>
      )}

      {/* FAQs */}
      <section>
        <h2 className="mb-4 flex items-center gap-2 text-xl font-bold tracking-[-0.02em] text-[#0e1413]">
          <HelpCircle className="h-5 w-5 text-teal-700" />
          <span>{isZh ? "常见问题（FAQ）" : "Frequently Asked Questions"}</span>
        </h2>
        <div className="grid gap-4 md:grid-cols-2">
          {alt.faqs.map((faq, idx) => (
            <div
              key={idx}
              className="rounded-2xl border border-[#e3e6e2] bg-white p-5"
            >
              <h3 className="text-sm font-semibold text-[#0e1413]">
                {getLocalizedText(faq.q, locale)}
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-[#586461] sm:text-sm">
                {getLocalizedText(faq.a, locale)}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
