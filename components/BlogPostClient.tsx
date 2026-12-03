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
import { useLanguage } from "./LanguageProvider";
import type { BlogCategory, BlogPost } from "@/lib/blog/types";

const CATEGORY_LABELS: Record<BlogCategory, { zh: string; en: string }> = {
  models: { zh: "TTS 模型解析", en: "TTS Models" },
  comparisons: { zh: "模型横评对比", en: "Comparisons" },
  guides: { zh: "配音实战指南", en: "Creator Guides" },
  engineering: { zh: "边缘架构工程", en: "Engineering" },
};

export function BlogPostClient({
  post,
  related,
}: {
  post: BlogPost;
  related: BlogPost[];
}) {
  const { locale } = useLanguage();
  const loc = locale === "zh" ? post.zh : post.en;

  return (
    <article className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Breadcrumb */}
      <nav
        aria-label="Breadcrumb"
        className="mb-6 flex flex-wrap items-center gap-2 text-xs text-stone-500"
      >
        <Link href="/" className="hover:text-stone-900">
          {locale === "zh" ? "首页" : "Home"}
        </Link>
        <span>/</span>
        <Link href="/blog" className="hover:text-stone-900">
          {locale === "zh" ? "博客" : "Blog"}
        </Link>
        <span>/</span>
        <span className="truncate text-stone-800">{loc.title}</span>
      </nav>

      {/* Article Header */}
      <header className="mb-8 border-b border-stone-200/90 pb-8">
        <div className="mb-4 flex flex-wrap items-center gap-2.5 text-xs text-stone-500">
          <span className="rounded-full bg-teal-50 px-3 py-1 font-medium text-teal-900 border border-teal-200/70">
            {CATEGORY_LABELS[post.category][locale]}
          </span>
          {post.featuredModel && (
            <span className="rounded-full border border-stone-200 bg-white px-3 py-1 font-medium text-stone-700">
              {post.featuredModel}
            </span>
          )}
          <span className="inline-flex items-center gap-1">
            <Calendar className="h-3.5 w-3.5" />
            {post.publishedAt}
          </span>
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3.5 w-3.5" />
            {locale === "zh"
              ? `约 ${post.readingMinutes} 分钟阅读`
              : `${post.readingMinutes} min read`}
          </span>
        </div>

        <h1 className="text-3xl font-bold leading-tight tracking-tight text-stone-950 sm:text-4xl">
          {loc.title}
        </h1>
        <p className="mt-4 text-base leading-relaxed text-stone-600 sm:text-lg">
          {loc.excerpt}
        </p>

        {/* Quick Table of Contents */}
        {loc.sections.length > 1 && (
          <div className="mt-6 rounded-xl border border-stone-200/80 bg-white/80 p-4">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-stone-500">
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
      <section className="mt-10 rounded-2xl border border-teal-800/15 bg-gradient-to-br from-teal-900 to-teal-800 p-6 text-white sm:p-8">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-100">
              <Volume2 className="h-4 w-4" />
              <span>VoxoraTTS</span>
            </div>
            <h2 className="mt-1.5 text-xl font-bold tracking-tight">
              {loc.ctaTitle}
            </h2>
            <p className="mt-1.5 max-w-xl text-sm text-teal-100/90">
              {loc.ctaDescription}
            </p>
          </div>
          <Link
            href="/"
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-semibold text-teal-950 shadow-xs transition-colors hover:bg-stone-100"
          >
            {locale === "zh" ? "前往免费试听" : "Try Live in Studio"}
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>

      {/* Related Articles */}
      {related.length > 0 && (
        <section className="mt-12">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-bold text-stone-950">
              {locale === "zh" ? "延伸阅读" : "Related Articles"}
            </h2>
            <Link
              href="/blog"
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
                  href={`/blog/${item.slug}`}
                  className="rounded-xl border border-stone-200/90 bg-white p-4 transition-colors hover:border-teal-700/40"
                >
                  <p className="text-xs text-stone-500">{item.publishedAt}</p>
                  <h3 className="mt-1 text-sm font-semibold text-stone-950">
                    {itemLoc.title}
                  </h3>
                  <p className="mt-1.5 line-clamp-2 text-xs text-stone-600">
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
