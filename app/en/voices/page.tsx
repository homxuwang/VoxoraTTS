import type { Metadata } from "next";
import { VoicesHubView } from "@/components/SeoLandingTemplates";
import { buildVoicesHubMetadata } from "@/lib/seo-pages-metadata";

export const dynamic = "force-static";

export const metadata: Metadata = buildVoicesHubMetadata("en");

export default function EnglishVoicesPage() {
  return <VoicesHubView locale="en" />;
}
