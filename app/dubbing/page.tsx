import type { Metadata } from "next";
import { Suspense } from "react";
import { DubbingPilotClient } from "@/components/DubbingPilotClient";
import { DUBBING_PILOT } from "@/lib/dubbing/config";

export const dynamic = "force-static";

export const metadata: Metadata = {
  title: `跨境短视频三语配音 · ¥${DUBBING_PILOT.priceCny}/套或 ${DUBBING_PILOT.priceCredits.toLocaleString()} 积分 | VoxoraTTS`,
  description: `把一条中文带货文案做成英语、日语、韩语 3 条 MP3 配音，人工逐句校对译文和发音，48 小时交付。支持单买 ¥${DUBBING_PILOT.priceCny}/套或直接扣 ${DUBBING_PILOT.priceCredits.toLocaleString()} 站内积分。`,
};

export default function DubbingPilotPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl px-4 py-16 text-center text-sm text-stone-500">
          正在加载页面...
        </div>
      }
    >
      <DubbingPilotClient />
    </Suspense>
  );
}
