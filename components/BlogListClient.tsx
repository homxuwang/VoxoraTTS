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
  engineering: { zh: "语音工程实践", en: "Engineering" },
};

export function BlogListClient({ posts }: { posts: BlogPost[] }) {
  const { locale, hrefFor } = useLanguage();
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
      <header className="mb-10 border-b border-[#e3e6e2] pb-8">
        <p className="inline-flex items-center gap-1.5 font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-teal-700">
          <BookOpen className="h-3.5 w-3.5" />
          <span>
            {locale === "zh"
              ? "AI 语音合成模型评测与实战专栏"
              : "TTS Journal · Model Reviews & Voice Workflows"}
          </span>
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-[-0.03em] text-[#0e1413] sm:text-4xl">
          {locale === "zh"
            ? "VoxoraTTS 语音博客"
            : "VoxoraTTS Blog & Model Library"}
        </h1>
        <p className="mt-3 max-w-2xl text-base leading-relaxed text-[#55615e]">
          {locale === "zh"
            ? "深度解析主流 AI 文字转语音（TTS）模型：拆解 Chirp 3: HD、小米 MiMo-V2.5-TTS、BreezeBlue v2、Kokoro-82M、CosyVoice 等核心能力，分享高完播配音工作流与音色选择技巧。"
            : "In-depth guides to AI Text-to-Speech models—comparing Chirp 3: HD, Xiaomi MiMo-V2.5-TTS, BreezeBlue v2, Kokoro-82M, CosyVoice, and practical creator workflows."}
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
                    "rounded-full px-3.5 py-1.5 text-xs font-medium transition-all duration-150 cursor-pointer",
                    category === key
                      ? "bg-[#0e1b1a] text-white shadow-2xs"
                      : "border border-[#dfe3de] bg-white text-[#525e5b] hover:border-[#c6cdc7] hover:text-[#0e1413]"
                  )}
                >
                  {CATEGORY_LABELS[key][locale]}
                </button>
              )
            )}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#85918e]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                locale === "zh"
                  ? "搜索模型或关键词，如 Chirp / MiMo..."
                  : "Search models, e.g. Chirp, Kokoro..."
              }
              className="w-full rounded-xl border border-[#dfe3de] bg-white py-2 pl-8.5 pr-3 text-xs text-[#0e1413] placeholder:text-[#8f9b98] transition-all focus:border-teal-700/75 focus:outline-none focus:ring-3 focus:ring-teal-700/10"
            />
          </div>
        </div>
      </header>

      {/* Featured Latest Post */}
      {featured && (
        <article className="studio-card-interactive mb-10 overflow-hidden rounded-2xl">
          <Link href={hrefFor(`/blog/${featured.slug}`)} className="group block p-6 sm:p-8">
            <div className="mb-3 flex flex-wrap items-center gap-2 text-xs text-[#697572]">
              <span className="inline-flex items-center gap-1 rounded-full bg-[#0e1b1a] px-2.5 py-0.5 font-medium text-teal-300">
                <Sparkles className="h-3 w-3" />
                {locale === "zh" ? "最新推荐" : "Latest"}
              </span>
              <span className="rounded-full border border-[#e3e6e2] bg-[#f6f8f6] px-2.5 py-0.5 font-medium text-[#3b4744]">
                {CATEGORY_LABELS[featured.category][locale]}
              </span>
              <span className="inline-flex items-center gap-1 font-mono text-[11px]">
                <Calendar className="h-3.5 w-3.5" />
                {featured.publishedAt}
              </span>
              <span className="inline-flex items-center gap-1 font-mono text-[11px]">
                <Clock className="h-3.5 w-3.5" />
                {locale === "zh"
                  ? `${featured.readingMinutes} 分钟阅读`
                  : `${featured.readingMinutes} min read`}
              </span>
            </div>

            <h2 className="text-2xl font-bold tracking-[-0.025em] text-[#0e1413] transition-colors group-hover:text-teal-800 sm:text-3xl">
              {(locale === "zh" ? featured.zh : featured.en).title}
            </h2>
            <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[#55615e] sm:text-base">
              {(locale === "zh" ? featured.zh : featured.en).excerpt}
            </p>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap gap-1.5">
                {featured.tags.slice(0, 5).map((tag) => (
                  <span
                    key={tag}
                    className="rounded-md bg-[#eff2ef] px-2 py-0.5 text-[11px] font-medium text-[#55615e]"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
              <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0e1413] transition-colors group-hover:text-teal-800">
                {locale === "zh" ? "阅读全文" : "Read article"}
                <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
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
                className="studio-card-interactive flex flex-col justify-between rounded-2xl p-6"
              >
                <div>
                  <div className="mb-3 flex flex-wrap items-center gap-2 text-xs text-[#697572]">
                    <span className="rounded-full border border-[#e3e6e2] bg-[#f6f8f6] px-2.5 py-0.5 font-medium text-[#3b4744]">
                      {CATEGORY_LABELS[post.category][locale]}
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono text-[11px]">
                      <Calendar className="h-3 w-3" />
                      {post.publishedAt}
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono text-[11px]">
                      <Clock className="h-3 w-3" />
                      {locale === "zh"
                        ? `${post.readingMinutes} 分钟`
                        : `${post.readingMinutes} min`}
                    </span>
                  </div>

                  <Link href={hrefFor(`/blog/${post.slug}`)} className="group block">
                    <h2 className="text-lg font-bold leading-snug tracking-[-0.015em] text-[#0e1413] transition-colors group-hover:text-teal-800">
                      {loc.title}
                    </h2>
                    <p className="mt-2.5 line-clamp-3 text-sm leading-relaxed text-[#55615e]">
                      {loc.excerpt}
                    </p>
                  </Link>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-[#eaede9] pt-4">
                  <div className="flex flex-wrap gap-1.5">
                    {post.tags.slice(0, 3).map((tag) => (
                      <span
                        key={tag}
                        className="rounded-md bg-[#eff2ef] px-2 py-0.5 text-[11px] text-[#55615e]"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                  <Link
                    href={hrefFor(`/blog/${post.slug}`)}
                    className="group inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-[#0e1413] transition-colors hover:text-teal-800"
                  >
                    {locale === "zh" ? "阅读" : "Read"}
                    <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      ) : !featured ? (
        <div className="rounded-2xl border border-dashed border-[#cfd5cf] bg-white/70 p-10 text-center text-sm text-[#636f6c]">
          {locale === "zh"
            ? "没有找到匹配的 TTS 文章，换个关键词试试吧。"
            : "No matching TTS articles found. Try another keyword."}
        </div>
      ) : null}

      {/* Bottom Machined Obsidian Studio Conversion Banner */}
      <section className="studio-console mt-12 rounded-2xl p-6 text-white sm:p-8">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="inline-flex items-center gap-1.5 font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-teal-300">
              <Volume2 className="h-3.5 w-3.5" />
              <span>VoxoraTTS Studio</span>
            </div>
            <h2 className="mt-2 text-xl font-bold tracking-[-0.025em] sm:text-2xl">
              {locale === "zh"
                ? "看完评测想亲自试听？立即免费生成你的第一段 AI 配音"
                : "Ready to hear the difference? Try these TTS models live for free"}
            </h2>
            <p className="mt-1.5 max-w-2xl text-sm text-white/65">
              {locale === "zh"
                ? "免费试听 Google Chirp 3: HD、Neural2、WaveNet；免费注册再送 100 积分体验小米 MiMo-V2.5-TTS 与 BreezeBlue v2。"
                : "Synthesize free with Google Chirp 3: HD, Neural2, and WaveNet—or register free for 100 trial credits on MiMo-V2.5-TTS & BreezeBlue v2."}
            </p>
          </div>
          <Link
            href={hrefFor("/")}
            className="group inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-teal-400 px-5 py-3 text-sm font-semibold text-[#071514] shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_8px_24px_-8px_rgba(45,212,191,0.5)] transition-all hover:bg-teal-300"
          >
            <span>{locale === "zh" ? "打开语音工作室" : "Open Voice Studio"}</span>
            <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
          </Link>
        </div>
      </section>
    </div>
  );
}
