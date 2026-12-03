"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Calendar,
  Clock,
  Search,
  Sparkles,
  Volume2,
} from "lucide-react";
import { useLanguage } from "./LanguageProvider";
import type { BlogCategory, BlogPost } from "@/lib/blog/types";
import { cn } from "@/lib/utils";

const CATEGORY_LABELS: Record<
  "all" | BlogCategory,
  { zh: string; en: string }
> = {
  all: { zh: "全部文章", en: "All Articles" },
  models: { zh: "TTS 模型解析", en: "TTS Models" },
  comparisons: { zh: "模型横评对比", en: "Comparisons" },
  guides: { zh: "配音实战指南", en: "Creator Guides" },
  engineering: { zh: "边缘架构工程", en: "Engineering" },
};

export function BlogListClient({ posts }: { posts: BlogPost[] }) {
  const { locale } = useLanguage();
  const [category, setCategory] = useState<"all" | BlogCategory>("all");
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return posts.filter((post) => {
      if (category !== "all" && post.category !== category) return false;
      if (!q) return true;
      const loc = locale === "zh" ? post.zh : post.en;
      return (
        loc.title.toLowerCase().includes(q) ||
        loc.excerpt.toLowerCase().includes(q) ||
        post.tags.some((tag) => tag.toLowerCase().includes(q)) ||
        (post.featuredModel?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [posts, category, query, locale]);

  const featured =
    category === "all" && !query.trim() && filtered.length > 0
      ? filtered[0]
      : null;
  const gridPosts = featured ? filtered.slice(1) : filtered;

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Masthead */}
      <header className="mb-10 border-b border-stone-200/90 pb-8">
        <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-teal-200/80 bg-teal-50/80 px-3 py-1 text-xs font-medium text-teal-900">
          <BookOpen className="h-3.5 w-3.5 text-teal-700" />
          <span>
            {locale === "zh"
              ? "每日更新 · AI 语音合成模型评测与实战专栏"
              : "Daily TTS Journal · Model Reviews, Benchmarks & Voice Workflows"}
          </span>
        </div>
        <h1 className="text-3xl font-bold tracking-tight text-stone-950 sm:text-4xl">
          {locale === "zh"
            ? "VoxoraTTS 技术博客"
            : "VoxoraTTS Blog & Model Library"}
        </h1>
        <p className="mt-3 max-w-2xl text-base leading-relaxed text-stone-600">
          {locale === "zh"
            ? "每天更新一篇高质量 AI 文字转语音（TTS）深度文章：拆解 Chirp 3: HD、小米 MiMo-V2.5-TTS、BreezeBlue v2、Kokoro-82M、CosyVoice 等主流模型，分享高完播配音工作流与 Cloudflare 边缘架构经验。"
            : "Fresh daily deep dives into AI Text-to-Speech models—comparing Chirp 3: HD, Xiaomi MiMo-V2.5-TTS, BreezeBlue v2, Kokoro-82M, CosyVoice, and practical creator workflows."}
        </p>

        {/* Filter & Search Bar */}
        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-1.5">
            {(Object.keys(CATEGORY_LABELS) as Array<"all" | BlogCategory>).map(
              (key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setCategory(key)}
                  className={cn(
                    "rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                    category === key
                      ? "bg-teal-800 text-white shadow-2xs"
                      : "border border-stone-200 bg-white text-stone-700 hover:border-stone-300 hover:bg-stone-50"
                  )}
                >
                  {CATEGORY_LABELS[key][locale]}
                </button>
              )
            )}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-stone-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                locale === "zh"
                  ? "搜索模型或关键词，如 Chirp / MiMo..."
                  : "Search models, e.g. Chirp, Kokoro..."
              }
              className="w-full rounded-lg border border-stone-200 bg-white py-1.5 pl-8 pr-3 text-xs text-stone-900 placeholder:text-stone-400 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/15"
            />
          </div>
        </div>
      </header>

      {/* Featured Latest Post */}
      {featured && (
        <article className="mb-10 overflow-hidden rounded-2xl border border-stone-200/90 bg-white shadow-xs transition-shadow hover:shadow-md">
          <Link href={`/blog/${featured.slug}`} className="block p-6 sm:p-8">
            <div className="mb-3 flex flex-wrap items-center gap-2 text-xs text-stone-500">
              <span className="inline-flex items-center gap-1 rounded-full bg-teal-800 px-2.5 py-0.5 font-medium text-white">
                <Sparkles className="h-3 w-3" />
                {locale === "zh" ? "最新推荐" : "Latest"}
              </span>
              <span className="rounded-full border border-stone-200 bg-stone-50 px-2.5 py-0.5 font-medium text-stone-700">
                {CATEGORY_LABELS[featured.category][locale]}
              </span>
              <span className="inline-flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5" />
                {featured.publishedAt}
              </span>
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" />
                {locale === "zh"
                  ? `${featured.readingMinutes} 分钟阅读`
                  : `${featured.readingMinutes} min read`}
              </span>
            </div>

            <h2 className="text-2xl font-bold tracking-tight text-stone-950 sm:text-3xl">
              {(locale === "zh" ? featured.zh : featured.en).title}
            </h2>
            <p className="mt-3 max-w-3xl text-sm leading-relaxed text-stone-600 sm:text-base">
              {(locale === "zh" ? featured.zh : featured.en).excerpt}
            </p>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap gap-1.5">
                {featured.tags.slice(0, 5).map((tag) => (
                  <span
                    key={tag}
                    className="rounded-md bg-stone-100 px-2 py-0.5 text-[11px] font-medium text-stone-600"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
              <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-teal-800">
                {locale === "zh" ? "阅读全文" : "Read article"}
                <ArrowRight className="h-4 w-4" />
              </span>
            </div>
          </Link>
        </article>
      )}

      {/* Article Grid */}
      {gridPosts.length > 0 ? (
        <div className="grid gap-6 md:grid-cols-2">
          {gridPosts.map((post) => {
            const loc = locale === "zh" ? post.zh : post.en;
            return (
              <article
                key={post.slug}
                className="flex flex-col justify-between rounded-2xl border border-stone-200/90 bg-white p-6 shadow-2xs transition-all hover:border-teal-700/40 hover:shadow-sm"
              >
                <div>
                  <div className="mb-3 flex flex-wrap items-center gap-2 text-xs text-stone-500">
                    <span className="rounded-full border border-stone-200 bg-stone-50 px-2.5 py-0.5 font-medium text-stone-700">
                      {CATEGORY_LABELS[post.category][locale]}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3 w-3" />
                      {post.publishedAt}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {locale === "zh"
                        ? `${post.readingMinutes} 分钟`
                        : `${post.readingMinutes} min`}
                    </span>
                  </div>

                  <Link href={`/blog/${post.slug}`} className="group block">
                    <h2 className="text-lg font-bold leading-snug text-stone-950 transition-colors group-hover:text-teal-800">
                      {loc.title}
                    </h2>
                    <p className="mt-2.5 line-clamp-3 text-sm leading-relaxed text-stone-600">
                      {loc.excerpt}
                    </p>
                  </Link>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-stone-100 pt-4">
                  <div className="flex flex-wrap gap-1.5">
                    {post.tags.slice(0, 3).map((tag) => (
                      <span
                        key={tag}
                        className="rounded-md bg-stone-100 px-2 py-0.5 text-[11px] text-stone-600"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                  <Link
                    href={`/blog/${post.slug}`}
                    className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-teal-800 hover:text-teal-950"
                  >
                    {locale === "zh" ? "阅读" : "Read"}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      ) : !featured ? (
        <div className="rounded-2xl border border-dashed border-stone-300 bg-white/70 p-10 text-center text-sm text-stone-500">
          {locale === "zh"
            ? "没有找到匹配的 TTS 文章，换个关键词试试吧。"
            : "No matching TTS articles found. Try another keyword."}
        </div>
      ) : null}

      {/* Bottom Studio Conversion Banner */}
      <section className="mt-12 rounded-2xl border border-teal-800/15 bg-gradient-to-br from-teal-900 to-teal-800 p-6 text-white sm:p-8">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-100">
              <Volume2 className="h-4 w-4" />
              <span>VoxoraTTS Studio</span>
            </div>
            <h2 className="mt-1.5 text-xl font-bold tracking-tight sm:text-2xl">
              {locale === "zh"
                ? "看完评测想亲自试听？立即免费生成你的第一段 AI 配音"
                : "Ready to hear the difference? Try these TTS models live for free"}
            </h2>
            <p className="mt-1.5 max-w-2xl text-sm text-teal-100/90">
              {locale === "zh"
                ? "免费试听 Google Chirp 3: HD、Neural2、WaveNet；免费注册再送 100 积分体验小米 MiMo-V2.5-TTS 与 BreezeBlue v2。"
                : "Synthesize free with Google Chirp 3: HD, Neural2, and WaveNet—or register free for 100 trial credits on MiMo-V2.5-TTS & BreezeBlue v2."}
            </p>
          </div>
          <Link
            href="/"
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-semibold text-teal-950 shadow-xs transition-colors hover:bg-stone-100"
          >
            {locale === "zh" ? "打开语音工作室" : "Open Voice Studio"}
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>
    </div>
  );
}
