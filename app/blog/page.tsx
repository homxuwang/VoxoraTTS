import type { Metadata } from "next";
import { BlogListClient } from "@/components/BlogListClient";
import { getAllBlogPosts } from "@/lib/blog";
import { getSiteUrl, SITE_NAME } from "@/lib/seo";

export const dynamic = "force-static";

const siteUrl = getSiteUrl();

export const metadata: Metadata = {
  title: "TTS 模型评测与 AI 配音博客 | TTS Models & Voice Blog",
  description:
    "AI 语音合成（TTS）深度评测与实战指南：对比 Google Chirp 3: HD、Neural2、WaveNet、小米 MiMo-V2.5-TTS、BreezeBlue v2、Kokoro-82M 与 CosyVoice，分享配音技巧与音色选型经验。",
  alternates: {
    canonical: `${siteUrl}/blog`,
  },
  openGraph: {
    type: "website",
    url: `${siteUrl}/blog`,
    siteName: SITE_NAME,
    title: "VoxoraTTS Blog — AI Text-to-Speech Models & Guides",
    description:
      "In-depth comparisons of Google Chirp 3: HD, Xiaomi MiMo-V2.5-TTS, BreezeBlue v2, Kokoro-82M, and AI voiceover workflows.",
    images: [
      {
        url: "/og-cover.png",
        width: 1200,
        height: 630,
        type: "image/png",
        alt: "VoxoraTTS Blog — AI Text-to-Speech Models & Guides",
      },
    ],
  },
};

export default function BlogIndexPage() {
  const posts = getAllBlogPosts();

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Blog",
    name: "VoxoraTTS Blog",
    url: `${siteUrl}/blog`,
    image: `${siteUrl}/og-cover.png`,
    publisher: {
      "@type": "Organization",
      name: SITE_NAME,
      url: siteUrl,
      logo: {
        "@type": "ImageObject",
        url: `${siteUrl}/logo.png`,
        width: 512,
        height: 512,
      },
    },
    description:
      "AI Text-to-Speech model reviews, comparisons, and creator voiceover workflows.",
    blogPost: posts.slice(0, 20).map((post) => ({
      "@type": "BlogPosting",
      headline: post.zh.title,
      alternativeHeadline: post.en.title,
      url: `${siteUrl}/blog/${post.slug}`,
      datePublished: post.publishedAt,
      author: {
        "@type": "Organization",
        name: post.author,
      },
    })),
  };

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
