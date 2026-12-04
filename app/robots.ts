import type { MetadataRoute } from "next";
import { shouldAllowIndexing } from "@/lib/env";
import { getSiteUrl } from "@/lib/seo";

export const dynamic = "force-static";

/**
 * Generates /robots.txt:
 * - Production: welcomes traditional search crawlers (Google, Bing) and AI Answer /
 *   GEO crawlers while blocking private/API paths.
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
        disallow: ["/api/", "/history", "/admin"],
      },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
