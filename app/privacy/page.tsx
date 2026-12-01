import type { Metadata } from "next";
import { LegalPageClient } from "@/components/LegalPageClient";

export const metadata: Metadata = {
  title: "Privacy Policy · 隐私政策",
  description:
    "VoxoraTTS Privacy Policy — how we collect, process, and retain your account and synthesized audio data.",
  alternates: {
    canonical: "/privacy",
  },
};

export default function PrivacyPage() {
  return <LegalPageClient type="privacy" />;
}
