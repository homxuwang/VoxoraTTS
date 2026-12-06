import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { VoiceLanguageLandingView } from "@/components/SeoLandingTemplates";
import { getVoiceLanguagePage, VOICE_LANGUAGE_PAGES } from "@/lib/seo-pages";
import { buildVoiceLanguageMetadata } from "@/lib/seo-pages-metadata";

export const dynamic = "force-static";

export function generateStaticParams() {
  return VOICE_LANGUAGE_PAGES.map((p) => ({ lang: p.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  const page = getVoiceLanguagePage(lang);
  if (!page) return { title: "Voices Not Found" };
  return buildVoiceLanguageMetadata(page, "en");
}

export default async function EnglishVoiceLanguagePage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  const page = getVoiceLanguagePage(lang);
  if (!page) notFound();
  return <VoiceLanguageLandingView page={page} locale="en" />;
}
