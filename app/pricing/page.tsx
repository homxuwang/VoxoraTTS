import type { Metadata } from "next";
import { Suspense } from "react";
import { PricingClient } from "@/components/PricingClient";

export const metadata: Metadata = {
  title: "Pricing",
  description:
    "Compare Free Tier (Google Cloud TTS) and Pro Tier (BreezeBlue Expressive Voices, Ad-Free Studio, Credit Packs & Monthly Subscription).",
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
