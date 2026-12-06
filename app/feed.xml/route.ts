import { getAllBlogPosts } from "@/lib/blog";
import { getSiteUrl, SITE_NAME } from "@/lib/seo";

export const dynamic = "force-static";

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/**
 * Generates an RSS 2.0 feed (/feed.xml) covering bilingual VoxoraTTS blog posts
 * for feed readers, news aggregators, and search/GEO crawlers.
 */
export function GET() {
  const siteUrl = getSiteUrl();
  const posts = getAllBlogPosts();
  const lastBuildDate = posts[0]?.publishedAt
    ? new Date(`${posts[0].publishedAt}T00:00:00.000Z`).toUTCString()
    : new Date("2026-12-06T00:00:00.000Z").toUTCString();

  const itemsXml = posts
    .flatMap((post) => {
      const pubDate = new Date(`${post.publishedAt}T00:00:00.000Z`).toUTCString();
      const categoriesXml = post.tags
        .map((tag) => `      <category>${escapeXml(tag)}</category>`)
        .join("\n");

      const enUrl = `${siteUrl}/en/blog/${post.slug}`;
      const zhUrl = `${siteUrl}/blog/${post.slug}`;

      return [
        `    <item>
      <title>${escapeXml(post.en.title)}</title>
      <link>${escapeXml(enUrl)}</link>
      <guid isPermaLink="true">${escapeXml(enUrl)}</guid>
      <pubDate>${pubDate}</pubDate>
      <description>${escapeXml(post.en.seoDescription)}</description>
${categoriesXml}
    </item>`,
        `    <item>
      <title>${escapeXml(post.zh.title)}</title>
      <link>${escapeXml(zhUrl)}</link>
      <guid isPermaLink="true">${escapeXml(zhUrl)}</guid>
      <pubDate>${pubDate}</pubDate>
      <description>${escapeXml(post.zh.seoDescription)}</description>
${categoriesXml}
    </item>`,
      ];
    })
    .join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(`${SITE_NAME} Blog — AI Text-to-Speech Models & Guides`)}</title>
    <link>${escapeXml(`${siteUrl}/blog`)}</link>
    <description>${escapeXml(
      "Bilingual AI Text-to-Speech model reviews, comparisons, and creator workflows from VoxoraTTS (Google Chirp 3: HD, Xiaomi MiMo-V2.5-TTS, BreezeBlue v2, Kokoro-82M)."
    )}</description>
    <language>en-us</language>
    <lastBuildDate>${lastBuildDate}</lastBuildDate>
    <atom:link href="${escapeXml(`${siteUrl}/feed.xml`)}" rel="self" type="application/rss+xml" />
${itemsXml}
  </channel>
</rss>
`;

  return new Response(xml, {
    headers: {
      "Content-Type": "application/rss+xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=3600",
    },
  });
}
