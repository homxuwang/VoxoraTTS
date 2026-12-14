import { getAllBlogPosts } from "@/lib/blog";
import { getSiteUrl } from "@/lib/seo";
import {
  ALTERNATIVE_PAGES,
  MODEL_LANDING_PAGES,
  VOICE_LANGUAGE_PAGES,
} from "@/lib/seo-pages";

export const dynamic = "force-static";

/**
 * Plain-text Chinese-only URL list (/sitemap-zh.txt) tailored for Baidu Search
 * Resource Platform (ziyuan.baidu.com), which parses newline-delimited TXT URL
 * lists cleanly without `xhtml:link` hreflang XML compatibility issues.
 */
export function GET() {
  const siteUrl = getSiteUrl();
  const posts = getAllBlogPosts();

  const urls = [
    `${siteUrl}/`,
    `${siteUrl}/voices`,
    `${siteUrl}/models`,
    `${siteUrl}/blog`,
    `${siteUrl}/pricing`,
    ...MODEL_LANDING_PAGES.map((m) => `${siteUrl}/models/${m.slug}`),
    ...VOICE_LANGUAGE_PAGES.map((v) => `${siteUrl}/voices/${v.slug}`),
    ...ALTERNATIVE_PAGES.map((a) => `${siteUrl}/alternatives/${a.slug}`),
    ...posts.map((p) => `${siteUrl}/blog/${p.slug}`),
    `${siteUrl}/privacy`,
    `${siteUrl}/terms`,
  ];

  return new Response(`${urls.join("\n")}\n`, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=3600",
    },
  });
}
