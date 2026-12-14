import type { Metadata } from "next";
import { Suspense } from "react";
import { PricingClient } from "@/components/PricingClient";
import { buildPricingJsonLd, buildPricingMetadata } from "@/lib/seo";

export const dynamic = "force-static";

export const metadata: Metadata = buildPricingMetadata("en");

export default function EnglishPricingPage() {
  const jsonLd = buildPricingJsonLd("en");

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <Suspense
        fallback={
          <div className="mx-auto max-w-6xl px-4 py-16 text-center text-sm text-stone-500">
            Loading pricing plans...
          </div>
        }
      >
        <PricingClient />
      </Suspense>
    </>
  );
}
