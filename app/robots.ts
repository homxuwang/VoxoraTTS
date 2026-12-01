import type { MetadataRoute } from "next";
import { getSiteUrl } from "@/lib/seo";

export const dynamic = "force-static";

/**
 * Generates /robots.txt welcoming traditional search crawlers (Google, Bing)
 * and AI Answer / GEO crawlers (OpenAI OAI-SearchBot/GPTBot, PerplexityBot,
 * ClaudeBot/Claude-SearchBot, Google-Extended) while blocking private/API paths.
 */
export default function robots(): MetadataRoute.Robots {
  const siteUrl = getSiteUrl();

  return {
    rules: [
      {
        userAgent: [
          "*",
          "Googlebot",
          "Bingbot",
          "OAI-SearchBot",
          "GPTBot",
          "ChatGPT-User",
          "PerplexityBot",
          "ClaudeBot",
          "Claude-SearchBot",
          "Google-Extended",
          "Applebot",
        ],
        allow: ["/", "/pricing", "/privacy", "/terms", "/llms.txt"],
        disallow: ["/api/", "/history"],
      },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
