import type { MetadataRoute } from "next";
import { shouldAllowIndexing } from "@/lib/env";
import { getSiteUrl } from "@/lib/seo";

export const dynamic = "force-static";

/**
 * Generates /robots.txt:
 * - Production: welcomes traditional search crawlers (Google, Bing, Baidu) and AI
 *   Answer / GEO crawlers while blocking private/API paths.
 * - Staging / Test: blocks all crawlers (`Disallow: /`) to prevent indexing test URLs
 *   or causing duplicate-content SEO penalties against production.
 */
export default function robots(): MetadataRoute.Robots {
  if (!shouldAllowIndexing()) {
    return {
      rules: [
        {
          userAgent: "*",
          disallow: "/",
        },
      ],
    };
  }

  const siteUrl = getSiteUrl();

  return {
    rules: [
      {
        userAgent: [
          "*",
          "Googlebot",
          "Bingbot",
          "Baiduspider",
          "Baiduspider-render",
          "OAI-SearchBot",
          "GPTBot",
          "ChatGPT-User",
          "PerplexityBot",
          "Perplexity-User",
          "ClaudeBot",
          "Claude-SearchBot",
          "Claude-User",
          "Google-Extended",
          "Applebot",
        ],
        allow: [
          "/",
          "/en",
          "/ko/blog",
          "/blog",
          "/pricing",
          "/voices",
          "/models",
          "/alternatives",
          "/privacy",
          "/terms",
          "/llms.txt",
          "/llms-full.txt",
          "/feed.xml",
          "/sitemap-zh.txt",
        ],
        disallow: ["/api/", "/history", "/admin"],
      },
    ],
    sitemap: [`${siteUrl}/sitemap.xml`, `${siteUrl}/sitemap-zh.txt`],
  };
}
