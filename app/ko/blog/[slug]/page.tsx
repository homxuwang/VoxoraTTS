import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { KoreanBlogPostClient } from "@/components/KoreanBlogPostClient";
import {
  getAllKoreanBlogPosts,
  getKoreanBlogPostBySlug,
  getRelatedKoreanBlogPosts,
} from "@/lib/blog";
import {
  buildKoreanBlogPostJsonLd,
  buildKoreanBlogPostMetadata,
} from "@/lib/blog/seo";

export const dynamic = "force-static";

export function generateStaticParams() {
  return getAllKoreanBlogPosts().map((post) => ({ slug: post.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const post = getKoreanBlogPostBySlug(slug);
  if (!post) {
    return { title: "글을 찾을 수 없습니다" };
  }
  return buildKoreanBlogPostMetadata(post);
}

export default async function KoreanBlogPostPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const post = getKoreanBlogPostBySlug(slug);
  if (!post) {
    notFound();
  }

  const related = getRelatedKoreanBlogPosts(post.slug, post.category, 2);
  const structuredData = buildKoreanBlogPostJsonLd(post);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
      />
      <KoreanBlogPostClient post={post} related={related} />
    </>
  );
}
