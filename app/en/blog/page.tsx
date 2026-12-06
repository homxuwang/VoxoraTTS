import type { Metadata } from "next";
import { BlogListClient } from "@/components/BlogListClient";
import { getAllBlogPosts } from "@/lib/blog";
import { buildBlogIndexJsonLd, buildBlogIndexMetadata } from "@/lib/blog/seo";

export const dynamic = "force-static";

export const metadata: Metadata = buildBlogIndexMetadata("en");

export default function EnglishBlogIndexPage() {
  const posts = getAllBlogPosts();
  const jsonLd = buildBlogIndexJsonLd(posts, "en");

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <BlogListClient posts={posts} />
    </>
  );
}
