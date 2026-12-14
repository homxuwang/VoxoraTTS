import type { Metadata } from "next";
import { LegalPageClient } from "@/components/LegalPageClient";
import { buildLocaleAlternates } from "@/lib/seo";

export const dynamic = "force-static";

export const metadata: Metadata = {
  title: "隐私政策 · Privacy Policy",
  description:
    "VoxoraTTS 隐私政策 — 说明我们如何收集、处理与保留您的账号信息及语音合成 MP3 数据。",
  alternates: buildLocaleAlternates("/privacy", "zh"),
};

export default function PrivacyPage() {
  return <LegalPageClient type="privacy" />;
}
