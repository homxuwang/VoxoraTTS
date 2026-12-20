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
import type { BlogCategory, KoreanBlogPost } from "@/lib/blog/types";

const KO_CATEGORY_LABELS: Record<BlogCategory, string> = {
  models: "TTS 모델 분석",
  comparisons: "모델 비교",
  guides: "크리에이터 가이드",
  engineering: "음성 엔지니어링",
};

export function KoreanBlogPostClient({
  post,
  related,
}: {
  post: KoreanBlogPost;
  related: KoreanBlogPost[];
}) {
  const loc = post.ko;
  const targetVoiceId = post.ctaVoiceId || "ko-KR-Chirp3-HD-Kore";
  const studioHref = `/en#voice=${encodeURIComponent(targetVoiceId)}`;

  return (
    <article lang="ko" className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Breadcrumb */}
      <nav
        aria-label="Breadcrumb"
        className="mb-6 flex flex-wrap items-center gap-2 text-xs text-stone-500"
      >
        <Link href="/en" className="hover:text-stone-900">
          홈
        </Link>
        <span>/</span>
        <Link href="/ko/blog" className="hover:text-stone-900">
          한국어 블로그
        </Link>
        <span>/</span>
        <span className="truncate text-stone-800">{loc.title}</span>
      </nav>

      {/* Article Header */}
      <header className="mb-8 border-b border-[#e3e6e2] pb-8">
        <div className="mb-4 flex flex-wrap items-center gap-2.5 text-xs text-[#697572]">
          <span className="rounded-full border border-teal-200/80 bg-teal-50/90 px-3 py-1 font-medium text-teal-900">
            {KO_CATEGORY_LABELS[post.category]}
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
            <Clock className="h-3.5 w-3.5" />약 {post.readingMinutes}분 소요
          </span>
        </div>

        <h1 className="text-3xl font-bold leading-tight tracking-[-0.03em] text-[#0e1413] sm:text-4xl">
          {loc.title}
        </h1>
        <p className="mt-4 text-base leading-relaxed text-[#55615e] sm:text-lg">
          {loc.excerpt}
        </p>

        {/* Above-the-fold Korean Voice Audition & Studio CTA Bar */}
        <div className="mt-5 flex flex-wrap items-center gap-2.5 rounded-2xl border border-teal-200/70 bg-gradient-to-r from-teal-50/80 to-white px-4 py-3">
          <HeroVoicePreviewButton
            voiceId={targetVoiceId}
            label="한국어 추천 음성 1초 미리듣기"
            playingLabel="재생 중지"
            loadingLabel="로딩 중..."
            placement={`ko_blog_top:${post.slug}`}
          />
          <Link
            href={studioHref}
            onClick={() =>
              trackEvent("seo_cta_click", {
                placement: "ko_blog_top",
                slug: post.slug,
                voice_id: targetVoiceId,
              })
            }
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0e1b1a] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-teal-900 sm:text-sm"
          >
            <Volume2 className="h-4 w-4 text-teal-300" />
            <span>무료 스튜디오에서 바로 써보기</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {/* Quick Table of Contents */}
        {loc.sections.length > 1 && (
          <div className="studio-surface mt-6 rounded-2xl p-4 sm:p-5">
            <p className="mb-2.5 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#6d7976]">
              목차 · IN THIS ARTICLE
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
                    자주 묻는 질문 (FAQ)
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
            <h2 className="text-2xl font-bold tracking-[-0.02em] text-[#0e1413]">
              {section.heading}
            </h2>

            {section.paragraphs.map((para, idx) => (
              <p
                key={idx}
                className="text-[15.5px] leading-[1.82] text-[#2c3835]"
              >
                {para}
              </p>
            ))}

            {section.bullets && section.bullets.length > 0 && (
              <ul className="space-y-2.5 rounded-2xl border border-[#e3e7e2] bg-white/80 p-5 text-sm leading-relaxed text-[#2c3835]">
                {section.bullets.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2.5">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-teal-700" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            )}

            {section.table && (
              <div className="overflow-x-auto rounded-2xl border border-[#dfe4df] bg-white shadow-2xs">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead className="border-b border-[#e3e7e2] bg-[#f5f8f5] text-[#0e1413]">
                    <tr>
                      {section.table.headers.map((header, i) => (
                        <th key={i} className="px-4 py-3 font-semibold">
                          {header}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#eef1ed] text-[#35413e]">
                    {section.table.rows.map((row, rIdx) => (
                      <tr key={rIdx} className="hover:bg-[#fafcfa]">
                        {row.map((cell, cIdx) => (
                          <td
                            key={cIdx}
                            className={
                              cIdx === 0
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
            )}

            {section.callout && (
              <div className="rounded-2xl border border-teal-200/90 bg-teal-50/70 p-5">
                <div className="flex items-start gap-2.5">
                  <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-teal-800" />
                  <div>
                    <p className="text-sm font-bold text-teal-950">
                      {section.callout.title}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-teal-900/90 sm:text-sm">
                      {section.callout.body}
                    </p>
                  </div>
                </div>
              </div>
            )}
          </section>
        ))}

        {/* FAQ Section */}
        {loc.faqs.length > 0 && (
          <section id="faq" className="scroll-mt-24 border-t border-[#e3e6e2] pt-8">
            <h2 className="flex items-center gap-2 text-2xl font-bold tracking-[-0.02em] text-[#0e1413]">
              <HelpCircle className="h-5 w-5 text-teal-700" />
              자주 묻는 질문 (FAQ)
            </h2>
            <div className="mt-4 space-y-3">
              {loc.faqs.map((faq, idx) => (
                <div
                  key={idx}
                  className="studio-surface rounded-2xl p-5"
                >
                  <h3 className="text-sm font-bold text-[#0e1413] sm:text-base">
                    Q. {faq.question}
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-[#4f5b58] sm:text-sm">
                    {faq.answer}
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Tags */}
        {post.tags.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 pt-2">
            <Tag className="h-3.5 w-3.5 text-[#7a8683]" />
            {post.tags.map((tag) => (
              <span
                key={tag}
                className="rounded-full border border-[#dfe4df] bg-white px-2.5 py-0.5 text-xs text-[#4f5b58]"
              >
                #{tag}
              </span>
            ))}
          </div>
        )}

        {/* Studio CTA */}
        <section className="studio-console rounded-2xl p-6 text-white sm:p-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="max-w-xl">
              <p className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.12em] text-teal-300">
                <Volume2 className="h-3.5 w-3.5" />
                VOXORATTS KOREAN STUDIO
              </p>
              <h2 className="mt-1.5 text-xl font-bold">{loc.ctaTitle}</h2>
              <p className="mt-1.5 text-xs leading-relaxed text-white/75 sm:text-sm">
                {loc.ctaDescription}
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <Link
                href={studioHref}
                className="inline-flex items-center gap-1.5 rounded-xl bg-teal-400 px-4 py-2.5 text-xs font-semibold text-[#071514] transition-colors hover:bg-teal-300"
              >
                지금 무료로 생성하기
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <Link
                href="/en/voices/korean-tts"
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-white/15"
              >
                한국어 14종 비교
              </Link>
            </div>
          </div>
        </section>

        {/* Related Korean Articles */}
        {related.length > 0 && (
          <section className="border-t border-[#e3e6e2] pt-8">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-[#0e1413]">
                함께 읽으면 좋은 한국어 TTS 가이드
              </h2>
              <Link
                href="/ko/blog"
                className="inline-flex items-center gap-1 text-xs font-semibold text-teal-800 hover:underline"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                목록으로
              </Link>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {related.map((item) => (
                <Link
                  key={item.slug}
                  href={`/ko/blog/${item.slug}`}
                  className="studio-card-interactive group rounded-2xl p-5"
                >
                  <p className="font-mono text-[11px] text-[#6d7976]">
                    {item.publishedAt} · {item.readingMinutes}분
                  </p>
                  <h3 className="mt-1.5 text-sm font-bold leading-snug text-[#0e1413] group-hover:text-teal-800 sm:text-base">
                    {item.ko.title}
                  </h3>
                  <p className="mt-2 line-clamp-2 text-xs text-[#5c6865]">
                    {item.ko.excerpt}
                  </p>
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>
    </article>
  );
}
