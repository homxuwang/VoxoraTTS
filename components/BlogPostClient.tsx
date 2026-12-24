"use client";

import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Clock,
  HelpCircle,
  Lightbulb,
  Tag,
  Volume2,
} from "lucide-react";
import { trackEvent } from "./GoogleAnalytics";
import { HeroVoicePreviewButton } from "./HeroVoicePreviewButton";
import { useLanguage } from "./LanguageProvider";
import type { BlogCategory, BlogPost } from "@/lib/blog/types";

const CATEGORY_LABELS: Record<BlogCategory, { zh: string; en: string }> = {
  models: { zh: "TTS 模型解析", en: "TTS Models" },
  comparisons: { zh: "模型横评对比", en: "Comparisons" },
  guides: { zh: "配音实战指南", en: "Creator Guides" },
  engineering: { zh: "语音工程实践", en: "Engineering" },
};

function resolveBlogPreviewVoiceId(post: BlogPost, locale: "zh" | "en"): string {
  const hint = `${post.slug} ${post.featuredModel ?? ""} ${post.tags.join(" ")}`.toLowerCase();
  if (hint.includes("kokoro") && hint.includes("supertonic")) return "af_heart";
  if (hint.includes("supertonic")) return "st3_f1_ko";
  if (hint.includes("korean") || hint.includes("ko-kr")) return "ko-KR-Chirp3-HD-Kore";
  if (hint.includes("mimo")) return "mimo_default";
  if (hint.includes("breeze")) return "voc_xeh3w54cqvnp";
  if (hint.includes("kokoro")) return "af_heart";
  if (hint.includes("japanese") || hint.includes("ja-jp")) return "ja-JP-Chirp3-HD-Aoede";
  return locale === "zh" ? "cmn-CN-Chirp3-HD-Aoede" : "en-US-Chirp3-HD-Aoede";
}

export function BlogPostClient({
  post,
  related,
}: {
  post: BlogPost;
  related: BlogPost[];
}) {
  const { locale, hrefFor } = useLanguage();
  const loc = locale === "zh" ? post.zh : post.en;
  const previewVoiceId = resolveBlogPreviewVoiceId(post, locale);
  const studioHref = hrefFor(`/#voice=${encodeURIComponent(previewVoiceId)}`);

  return (
    <article className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Breadcrumb */}
      <nav
        aria-label="Breadcrumb"
        className="mb-6 flex flex-wrap items-center gap-2 text-xs text-stone-500"
      >
        <Link href={hrefFor("/")} className="hover:text-stone-900">
          {locale === "zh" ? "首页" : "Home"}
        </Link>
        <span>/</span>
        <Link href={hrefFor("/blog")} className="hover:text-stone-900">
          {locale === "zh" ? "博客" : "Blog"}
        </Link>
        <span>/</span>
        <span className="truncate text-stone-800">{loc.title}</span>
      </nav>

      {/* Article Header */}
      <header className="mb-8 border-b border-[#e3e6e2] pb-8">
        <div className="mb-4 flex flex-wrap items-center gap-2.5 text-xs text-[#697572]">
          <span className="rounded-full border border-teal-200/80 bg-teal-50/90 px-3 py-1 font-medium text-teal-900">
            {CATEGORY_LABELS[post.category][locale]}
          </span>
          {post.featuredModel && (
            <span className="rounded-full border border-[#dfe3de] bg-white px-3 py-1 font-mono text-[11px] font-medium text-[#3b4744]">
              {post.featuredModel}
            </span>
          )}
          <span className="inline-flex items-center gap-1 font-mono text-[11px]">
            <Calendar className="h-3.5 w-3.5" />
            {post.publishedAt}
          </span>
          <span className="inline-flex items-center gap-1 font-mono text-[11px]">
            <Clock className="h-3.5 w-3.5" />
            {locale === "zh"
              ? `约 ${post.readingMinutes} 分钟阅读`
              : `${post.readingMinutes} min read`}
          </span>
        </div>

        <h1 className="text-3xl font-bold leading-tight tracking-[-0.03em] text-[#0e1413] sm:text-4xl">
          {loc.title}
        </h1>
        <p className="mt-4 text-base leading-relaxed text-[#55615e] sm:text-lg">
          {loc.excerpt}
        </p>

        {/* Above-the-fold Quick Try & Audition Conversion Bar */}
        <div className="mt-5 flex flex-wrap items-center gap-2.5 rounded-2xl border border-teal-200/70 bg-gradient-to-r from-teal-50/80 to-white px-4 py-3">
          <HeroVoicePreviewButton
            voiceId={previewVoiceId}
            label={locale === "zh" ? "1 秒试听本文推荐音色" : "Hear Sample Voice (1s)"}
            playingLabel={locale === "zh" ? "停止试听" : "Stop Sample"}
            loadingLabel={locale === "zh" ? "加载试听中..." : "Loading..."}
            placement={`blog_top:${post.slug}`}
          />
          <Link
            href={studioHref}
            onClick={() =>
              trackEvent("seo_cta_click", {
                placement: "blog_top",
                slug: post.slug,
                voice_id: previewVoiceId,
              })
            }
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0e1b1a] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-teal-900 sm:text-sm"
          >
            <Volume2 className="h-4 w-4 text-teal-300" />
            <span>
              {locale === "zh" ? "打开工作台免费合成" : "Try Free in Studio"}
            </span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {/* Quick Table of Contents */}
        {loc.sections.length > 1 && (
          <div className="studio-surface mt-6 rounded-2xl p-4 sm:p-5">
            <p className="mb-2.5 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#6d7976]">
              {locale === "zh" ? "本文目录" : "In this article"}
            </p>
            <ul className="flex flex-wrap gap-x-5 gap-y-1.5 text-sm">
              {loc.sections.map((section) => (
                <li key={section.id}>
                  <a
                    href={`#${section.id}`}
                    className="font-medium text-teal-800 hover:underline underline-offset-4"
                  >
                    {section.heading}
                  </a>
                </li>
              ))}
              {loc.faqs.length > 0 && (
                <li>
                  <a
                    href="#faq"
                    className="font-medium text-teal-800 hover:underline underline-offset-4"
                  >
                    {locale === "zh" ? "常见问题（FAQ）" : "FAQ"}
                  </a>
                </li>
              )}
            </ul>
          </div>
        )}
      </header>

      {/* Main Content Sections */}
      <div className="space-y-10">
        {loc.sections.map((section) => (
          <section
            key={section.id}
            id={section.id}
            className="scroll-mt-24 space-y-4"
          >
            <h2 className="text-xl font-bold tracking-tight text-stone-950 sm:text-2xl">
              {section.heading}
            </h2>

            {section.paragraphs.map((para, idx) => (
              <p
                key={idx}
                className="text-[15px] leading-7 text-stone-700 sm:text-base sm:leading-8"
              >
                {para}
              </p>
            ))}

            {section.bullets && section.bullets.length > 0 && (
              <ul className="space-y-2.5 rounded-xl border border-stone-200/80 bg-white p-5 text-sm leading-relaxed text-stone-700 sm:text-[15px]">
                {section.bullets.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2.5">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-teal-700" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            )}

            {section.table && (
              <div className="overflow-x-auto rounded-xl border border-stone-200 bg-white shadow-2xs">
                <table className="w-full min-w-[540px] border-collapse text-left text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-stone-200 bg-stone-50/90 text-stone-900">
                      {section.table.headers.map((header, idx) => (
                        <th key={idx} className="px-4 py-3 font-semibold">
                          {header}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100 text-stone-700">
                    {section.table.rows.map((row, rowIdx) => (
                      <tr key={rowIdx} className="hover:bg-stone-50/60">
                        {row.map((cell, cellIdx) => (
                          <td
                            key={cellIdx}
                            className={
                              cellIdx === 0
                                ? "px-4 py-3 font-medium text-stone-950"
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
            )}

            {section.actionLinks && section.actionLinks.length > 0 && (
              <div className="grid gap-3 pt-1 sm:grid-cols-2">
                {section.actionLinks.map((link) => (
                  <Link
                    key={link.href}
                    href={hrefFor(link.href)}
                    onClick={() =>
                      trackEvent("seo_cta_click", {
                        placement: "blog_table_cta",
                        slug: post.slug,
                        target: link.href,
                      })
                    }
                    className="group flex flex-col justify-between rounded-xl border border-teal-200/80 bg-gradient-to-br from-teal-50/60 via-white to-white p-4 transition-all hover:border-teal-400 hover:shadow-sm"
                  >
                    <div>
                      <p className="text-sm font-bold text-[#0e1413] group-hover:text-teal-900">
                        {link.label}
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-[#55615e]">
                        {link.description}
                      </p>
                    </div>
                    <span className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-teal-800 group-hover:text-teal-950">
                      <span>{link.cta}</span>
                      <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                    </span>
                  </Link>
                ))}
              </div>
            )}

            {section.callout && (
              <div className="rounded-xl border border-teal-200/90 bg-teal-50/70 p-5">
                <div className="flex items-center gap-2 text-sm font-semibold text-teal-950">
                  <Lightbulb className="h-4 w-4 text-teal-700" />
                  <span>{section.callout.title}</span>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-teal-900/90">
                  {section.callout.body}
                </p>
              </div>
            )}
          </section>
        ))}

        {/* FAQ Section */}
        {loc.faqs.length > 0 && (
          <section id="faq" className="scroll-mt-24 pt-4">
            <h2 className="mb-4 flex items-center gap-2 text-xl font-bold text-stone-950 sm:text-2xl">
              <HelpCircle className="h-5 w-5 text-teal-800" />
              <span>{locale === "zh" ? "常见问题（FAQ）" : "Frequently Asked Questions"}</span>
            </h2>
            <div className="space-y-3">
              {loc.faqs.map((faq, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-stone-200/90 bg-white p-5"
                >
                  <h3 className="text-sm font-semibold text-stone-950 sm:text-base">
                    {faq.question}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-stone-600">
                    {faq.answer}
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Tags */}
      <div className="mt-10 flex flex-wrap items-center gap-2 border-t border-stone-200/80 pt-6">
        <Tag className="h-3.5 w-3.5 text-stone-400" />
        {post.tags.map((tag) => (
          <span
            key={tag}
            className="rounded-full border border-stone-200 bg-white px-3 py-1 text-xs font-medium text-stone-600"
          >
            #{tag}
          </span>
        ))}
      </div>

      {/* Studio CTA Card */}
      <section className="studio-console mt-10 rounded-2xl p-6 text-white sm:p-8">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="inline-flex items-center gap-1.5 font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-teal-300">
              <Volume2 className="h-3.5 w-3.5" />
              <span>VoxoraTTS</span>
            </div>
            <h2 className="mt-2 text-xl font-bold tracking-[-0.025em]">
              {loc.ctaTitle}
            </h2>
            <p className="mt-1.5 max-w-xl text-sm text-white/65">
              {loc.ctaDescription}
            </p>
          </div>
          <Link
            href={hrefFor("/")}
            className="group inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-teal-400 px-5 py-3 text-sm font-semibold text-[#071514] shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_8px_24px_-8px_rgba(45,212,191,0.5)] transition-all hover:bg-teal-300"
          >
            <span>{locale === "zh" ? "前往免费试听" : "Try Live in Studio"}</span>
            <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
          </Link>
        </div>
      </section>

      {/* Related Articles */}
      {related.length > 0 && (
        <section className="mt-12">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-bold tracking-[-0.02em] text-[#0e1413]">
              {locale === "zh" ? "延伸阅读" : "Related Articles"}
            </h2>
            <Link
              href={hrefFor("/blog")}
              className="inline-flex items-center gap-1 text-xs font-medium text-teal-800 hover:underline"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              {locale === "zh" ? "返回全部博客" : "All blog posts"}
            </Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {related.slice(0, 2).map((item) => {
              const itemLoc = locale === "zh" ? item.zh : item.en;
              return (
                <Link
                  key={item.slug}
                  href={hrefFor(`/blog/${item.slug}`)}
                  className="studio-card-interactive block rounded-2xl p-5"
                >
                  <p className="font-mono text-[11px] text-[#75817e]">{item.publishedAt}</p>
                  <h3 className="mt-1.5 text-sm font-semibold text-[#0e1413]">
                    {itemLoc.title}
                  </h3>
                  <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[#586461]">
                    {itemLoc.excerpt}
                  </p>
                </Link>
              );
            })}
          </div>
        </section>
      )}
    </article>
  );
}
