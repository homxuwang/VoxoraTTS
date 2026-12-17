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
import type { BlogCategory, KoreanBlogPost } from "@/lib/blog/types";
import { cn } from "@/lib/utils";

const KO_CATEGORY_LABELS: Record<"all" | BlogCategory, string> = {
  all: "전체 글",
  models: "TTS 모델 분석",
  comparisons: "모델 비교",
  guides: "크리에이터 가이드",
  engineering: "음성 엔지니어링",
};

export function KoreanBlogListClient({ posts }: { posts: KoreanBlogPost[] }) {
  const [category, setCategory] = useState<"all" | BlogCategory>("all");
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return posts.filter((post) => {
      if (category !== "all" && post.category !== category) return false;
      if (!q) return true;
      return (
        post.ko.title.toLowerCase().includes(q) ||
        post.ko.excerpt.toLowerCase().includes(q) ||
        post.tags.some((tag) => tag.toLowerCase().includes(q)) ||
        (post.featuredModel?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [posts, category, query]);

  const featured =
    category === "all" && !query.trim() && filtered.length > 0
      ? filtered[0]
      : null;
  const gridPosts = featured ? filtered.slice(1) : filtered;

  return (
    <div lang="ko" className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Masthead */}
      <header className="mb-10 border-b border-[#e3e6e2] pb-8">
        <p className="inline-flex items-center gap-1.5 font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-teal-700">
          <BookOpen className="h-3.5 w-3.5" />
          <span>한국어 전용 AI TTS 가이드 · KOREAN VOICE JOURNAL</span>
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-[-0.03em] text-[#0e1413] sm:text-4xl">
          VoxoraTTS 한국어 TTS 블로그
        </h1>
        <p className="mt-3 max-w-2xl text-base leading-relaxed text-[#55615e]">
          한국어 사용자를 위한 무료 AI 음성 합성(TTS) 심층 가이드: Google Chirp
          3: HD, WaveNet, 브라우저 로컬 Supertonic 3 오프라인 합성, 쇼츠·릴스
          더빙 워크플로우와 무료 대안 비교를 정리합니다.
        </p>

        {/* Filter & Search Bar */}
        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-1.5">
            {(Object.keys(KO_CATEGORY_LABELS) as Array<"all" | BlogCategory>).map(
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
                  {KO_CATEGORY_LABELS[key]}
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
              placeholder="키워드 검색 (예: Supertonic, 쇼츠, 무료)..."
              className="w-full rounded-xl border border-[#dfe3de] bg-white py-2 pl-8.5 pr-3 text-xs text-[#0e1413] placeholder:text-[#8f9b98] transition-all focus:border-teal-700/75 focus:outline-none focus:ring-3 focus:ring-teal-700/10"
            />
          </div>
        </div>
      </header>

      {/* Featured Latest Post */}
      {featured && (
        <article className="studio-card-interactive mb-10 overflow-hidden rounded-2xl">
          <Link href={`/ko/blog/${featured.slug}`} className="group block p-6 sm:p-8">
            <div className="mb-3 flex flex-wrap items-center gap-2 text-xs text-[#697572]">
              <span className="inline-flex items-center gap-1 rounded-full border border-teal-200 bg-teal-50 px-2.5 py-0.5 font-semibold text-teal-900">
                <Sparkles className="h-3 w-3" />
                최신 추천 가이드
              </span>
              <span className="rounded-full border border-[#dfe3de] bg-[#f7f9f7] px-2.5 py-0.5 font-medium text-[#3b4744]">
                {KO_CATEGORY_LABELS[featured.category]}
              </span>
              {featured.featuredModel && (
                <span className="font-mono text-[11px] text-[#55615e]">
                  {featured.featuredModel}
                </span>
              )}
              <span className="inline-flex items-center gap-1 font-mono text-[11px]">
                <Calendar className="h-3 w-3" />
                {featured.publishedAt}
              </span>
              <span className="inline-flex items-center gap-1 font-mono text-[11px]">
                <Clock className="h-3 w-3" />약 {featured.readingMinutes}분 소요
              </span>
            </div>

            <h2 className="text-2xl font-bold tracking-[-0.025em] text-[#0e1413] transition-colors group-hover:text-teal-800 sm:text-3xl">
              {featured.ko.title}
            </h2>
            <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[#55615e] sm:text-base">
              {featured.ko.excerpt}
            </p>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-1.5">
                {featured.tags.slice(0, 4).map((tag) => (
                  <span
                    key={tag}
                    className="rounded-md bg-[#f2f5f2] px-2 py-0.5 text-[11px] text-[#4c5855]"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-teal-800 transition-transform group-hover:translate-x-0.5">
                전체 글 읽기
                <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </div>
          </Link>
        </article>
      )}

      {/* Article Grid */}
      {gridPosts.length === 0 && !featured ? (
        <div className="rounded-2xl border border-dashed border-[#d7ddd8] bg-white/70 py-16 text-center text-sm text-[#6b7774]">
          검색 조건에 맞는 한국어 가이드가 없습니다.
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {gridPosts.map((post) => (
            <article
              key={post.slug}
              className="studio-card-interactive flex flex-col overflow-hidden rounded-2xl"
            >
              <Link
                href={`/ko/blog/${post.slug}`}
                className="group flex flex-1 flex-col p-5 sm:p-6"
              >
                <div className="mb-3 flex flex-wrap items-center gap-2 text-[11px] text-[#6d7976]">
                  <span className="rounded-full border border-[#dfe3de] bg-[#f7f9f7] px-2.5 py-0.5 font-medium text-[#3b4744]">
                    {KO_CATEGORY_LABELS[post.category]}
                  </span>
                  <span className="inline-flex items-center gap-1 font-mono">
                    <Calendar className="h-3 w-3" />
                    {post.publishedAt}
                  </span>
                  <span className="inline-flex items-center gap-1 font-mono">
                    <Clock className="h-3 w-3" />
                    {post.readingMinutes}분
                  </span>
                </div>

                <h2 className="text-lg font-bold leading-snug tracking-[-0.02em] text-[#0e1413] transition-colors group-hover:text-teal-800">
                  {post.ko.title}
                </h2>
                <p className="mt-2.5 flex-1 text-xs leading-relaxed text-[#5c6865] line-clamp-3">
                  {post.ko.excerpt}
                </p>

                <div className="mt-4 flex items-center justify-between border-t border-[#eef1ed] pt-3.5 text-xs">
                  <span className="truncate font-mono text-[10.5px] text-[#6d7976]">
                    {post.featuredModel || "Korean TTS"}
                  </span>
                  <span className="inline-flex shrink-0 items-center gap-1 font-semibold text-teal-800 transition-transform group-hover:translate-x-0.5">
                    읽기
                    <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </Link>
            </article>
          ))}
        </div>
      )}

      {/* Korean Voice Studio CTA Banner */}
      <section className="studio-console mt-12 rounded-2xl p-6 text-white sm:p-8">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="max-w-2xl">
            <p className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.12em] text-teal-300">
              <Volume2 className="h-3.5 w-3.5" />
              14종 무료 한국어 AI 음성 · 클라우드 + 브라우저 로컬
            </p>
            <h2 className="mt-2 text-xl font-bold tracking-tight sm:text-2xl">
              회원가입 없이 지금 바로 한국어 AI 목소리를 만들어 보세요
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-white/75 sm:text-sm">
              Google Chirp 3: HD(6종), WaveNet(4종·800자), Neural2(2종)와
              브라우저 로컬 Supertonic 3(2종·3,000자 44.1 kHz WAV)까지 0크레딧으로
              즉시 테스트할 수 있습니다.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Link
              href="/en#voice=ko-KR-Chirp3-HD-Kore"
              className="inline-flex items-center gap-1.5 rounded-xl bg-teal-400 px-4 py-2.5 text-xs font-semibold text-[#071514] transition-colors hover:bg-teal-300"
            >
              무료 스튜디오 열기
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <Link
              href="/en/voices/korean-tts"
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-white/15"
            >
              한국어 14종 전체 보기
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
