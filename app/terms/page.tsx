import type { Metadata } from "next";
import { LegalPageClient } from "@/components/LegalPageClient";
import { buildLocaleAlternates } from "@/lib/seo";

export const dynamic = "force-static";

export const metadata: Metadata = {
  title: "用户协议 · Terms of Service",
  description:
    "VoxoraTTS 用户服务协议 — 合理使用规范、积分与退款说明、云端音频保留策略及开源声明。",
  alternates: buildLocaleAlternates("/terms", "zh"),
};

export default function TermsPage() {
  return <LegalPageClient type="terms" />;
}
