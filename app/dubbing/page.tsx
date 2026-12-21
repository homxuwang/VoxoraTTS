import type { Metadata } from "next";
import { Suspense } from "react";
import { DubbingPilotClient } from "@/components/DubbingPilotClient";
import { DUBBING_PILOT } from "@/lib/dubbing/config";

export const dynamic = "force-static";

export const metadata: Metadata = {
  title: `跨境电商短视频三语配音包 · 试价 ¥${DUBBING_PILOT.priceCny}/套 | VoxoraTTS`,
  description:
    "中文带货文案转英语、日语、韩语三语短视频配音包，人工核对译文与发音，48 小时交付。首批限量 5 家独立网店试用。",
};

export default function DubbingPilotPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl px-4 py-16 text-center text-sm text-stone-500">
          正在加载跨境配音试点页...
        </div>
      }
    >
      <DubbingPilotClient />
    </Suspense>
  );
}
