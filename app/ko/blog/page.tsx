import type { Metadata } from "next";
import { KoreanBlogListClient } from "@/components/KoreanBlogListClient";
import { getAllKoreanBlogPosts } from "@/lib/blog";
import {
  buildKoreanBlogIndexJsonLd,
  buildKoreanBlogIndexMetadata,
} from "@/lib/blog/seo";

export const dynamic = "force-static";

export const metadata: Metadata = buildKoreanBlogIndexMetadata();

export default function KoreanBlogIndexPage() {
  const posts = getAllKoreanBlogPosts();
  const jsonLd = buildKoreanBlogIndexJsonLd(posts);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <KoreanBlogListClient posts={posts} />
    </>
  );
}
