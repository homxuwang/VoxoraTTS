import type { Metadata } from "next";
import { VoicesHubView } from "@/components/SeoLandingTemplates";
import { buildVoicesHubMetadata } from "@/lib/seo-pages-metadata";

export const dynamic = "force-static";

export const metadata: Metadata = buildVoicesHubMetadata("zh");

export default function VoicesPage() {
  return <VoicesHubView locale="zh" />;
}
