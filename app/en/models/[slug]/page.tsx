import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ModelLandingView } from "@/components/SeoLandingTemplates";
import { getModelLandingPage, MODEL_LANDING_PAGES } from "@/lib/seo-pages";
import { buildModelPageMetadata } from "@/lib/seo-pages-metadata";

export const dynamic = "force-static";

export function generateStaticParams() {
  return MODEL_LANDING_PAGES.map((m) => ({ slug: m.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const model = getModelLandingPage(slug);
  if (!model) return { title: "Model Not Found" };
  return buildModelPageMetadata(model, "en");
}

export default async function EnglishModelDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const model = getModelLandingPage(slug);
  if (!model) notFound();
  return <ModelLandingView model={model} locale="en" />;
}
