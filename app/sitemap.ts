import type { MetadataRoute } from "next";
import { getAllBlogPosts } from "@/lib/blog";
import { buildSitemapLanguages, getSiteUrl } from "@/lib/seo";
import {
  ALTERNATIVE_PAGES,
  MODEL_LANDING_PAGES,
  VOICE_LANGUAGE_PAGES,
} from "@/lib/seo-pages";

export const dynamic = "force-static";

function bilingualEntries(
  basePath: string,
  lastModified: Date,
  changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"],
  priority: number
): MetadataRoute.Sitemap {
  const siteUrl = getSiteUrl();
  const zhUrl = basePath === "/" ? `${siteUrl}/` : `${siteUrl}${basePath}`;
  const enUrl = basePath === "/" ? `${siteUrl}/en` : `${siteUrl}/en${basePath}`;
  const languages = buildSitemapLanguages(basePath);

  return [
    {
      url: zhUrl,
      lastModified,
      changeFrequency,
      priority,
      alternates: { languages },
    },
    {
      url: enUrl,
      lastModified,
      changeFrequency,
      priority,
      alternates: { languages },
    },
  ];
}

export default function sitemap(): MetadataRoute.Sitemap {
  const posts = getAllBlogPosts();
  const latestPostDate = posts[0]?.publishedAt
    ? new Date(`${posts[0].publishedAt}T00:00:00.000Z`)
    : new Date("2026-12-06T00:00:00.000Z");
  const legalDate = new Date("2026-12-01T00:00:00.000Z");

  return [
    ...bilingualEntries("/", latestPostDate, "weekly", 1.0),
    ...bilingualEntries("/voices", latestPostDate, "weekly", 0.92),
    ...bilingualEntries("/models", latestPostDate, "weekly", 0.92),
    ...bilingualEntries("/blog", latestPostDate, "daily", 0.9),
    ...bilingualEntries("/pricing", latestPostDate, "weekly", 0.88),

    ...MODEL_LANDING_PAGES.flatMap((model) =>
      bilingualEntries(`/models/${model.slug}`, latestPostDate, "weekly", 0.9)
    ),
    ...VOICE_LANGUAGE_PAGES.flatMap((langPage) =>
      bilingualEntries(`/voices/${langPage.slug}`, latestPostDate, "weekly", 0.86)
    ),
    ...ALTERNATIVE_PAGES.flatMap((alt) =>
      bilingualEntries(`/alternatives/${alt.slug}`, latestPostDate, "weekly", 0.88)
    ),
    ...posts.flatMap((post) =>
      bilingualEntries(
        `/blog/${post.slug}`,
        new Date(`${post.updatedAt ?? post.publishedAt}T00:00:00.000Z`),
        "monthly",
        0.82
      )
    ),

    ...bilingualEntries("/privacy", legalDate, "monthly", 0.35),
    ...bilingualEntries("/terms", legalDate, "monthly", 0.35),
  ];
}
