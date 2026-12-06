import type { Metadata } from "next";
import { ModelsHubView } from "@/components/SeoLandingTemplates";
import { buildModelsHubMetadata } from "@/lib/seo-pages-metadata";

export const dynamic = "force-static";

export const metadata: Metadata = buildModelsHubMetadata("en");

export default function EnglishModelsPage() {
  return <ModelsHubView locale="en" />;
}
