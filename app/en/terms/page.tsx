import type { Metadata } from "next";
import { LegalPageClient } from "@/components/LegalPageClient";
import { buildLocaleAlternates } from "@/lib/seo";

export const dynamic = "force-static";

export const metadata: Metadata = {
  title: "Terms of Service",
  description:
    "VoxoraTTS Terms of Service — acceptable use, credits, automatic refunds, cloud audio retention policy, and Apache-2.0 open-source notice.",
  alternates: buildLocaleAlternates("/terms", "en"),
};

export default function EnglishTermsPage() {
  return <LegalPageClient type="terms" />;
}
