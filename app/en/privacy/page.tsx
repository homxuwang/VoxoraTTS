import type { Metadata } from "next";
import { LegalPageClient } from "@/components/LegalPageClient";
import { buildLocaleAlternates } from "@/lib/seo";

export const dynamic = "force-static";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "VoxoraTTS Privacy Policy — how we collect, process, and retain your account and synthesized MP3 audio data.",
  alternates: buildLocaleAlternates("/privacy", "en"),
};

export default function EnglishPrivacyPage() {
  return <LegalPageClient type="privacy" />;
}
