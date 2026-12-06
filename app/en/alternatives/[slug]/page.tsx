import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AlternativeLandingView } from "@/components/SeoLandingTemplates";
import { ALTERNATIVE_PAGES, getAlternativePage } from "@/lib/seo-pages";
import { buildAlternativePageMetadata } from "@/lib/seo-pages-metadata";

export const dynamic = "force-static";

export function generateStaticParams() {
  return ALTERNATIVE_PAGES.map((a) => ({ slug: a.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const alt = getAlternativePage(slug);
  if (!alt) return { title: "Comparison Not Found" };
  return buildAlternativePageMetadata(alt, "en");
}

export default async function EnglishAlternativeDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const alt = getAlternativePage(slug);
  if (!alt) notFound();
  return <AlternativeLandingView alt={alt} locale="en" />;
}
