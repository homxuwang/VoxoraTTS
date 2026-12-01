import type { Metadata } from "next";
import { LegalPageClient } from "@/components/LegalPageClient";

export const metadata: Metadata = {
  title: "Terms of Service · 用户协议",
  description:
    "VoxoraTTS Terms of Service — acceptable use, credits, retention policy, and open-source notice.",
  alternates: {
    canonical: "/terms",
  },
};

export default function TermsPage() {
  return <LegalPageClient type="terms" />;
}
