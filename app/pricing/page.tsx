import type { Metadata } from "next";
import { Suspense } from "react";
import { PricingClient } from "@/components/PricingClient";

export const metadata: Metadata = {
  title: "套餐与定价 · Pricing",
  description:
    "对比 VoxoraTTS 免费版（Google Chirp 3 HD / WaveNet / 开源 TTS + 注册赠 100 积分，R2 保存 1 天）与收费版（小米 MiMo-V2.5-TTS / BreezeBlue v2，积分包与月度会员，R2 保留 30 天）。",
  alternates: {
    canonical: "/pricing",
  },
};

export default function PricingPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl px-4 py-16 text-center text-sm text-stone-500">
          Loading pricing plans...
        </div>
      }
    >
      <PricingClient />
    </Suspense>
  );
}
