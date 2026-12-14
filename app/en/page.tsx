import type { Metadata } from "next";
import { SeoStructuredData } from "@/components/SeoStructuredData";
import { StudioSeoSection } from "@/components/StudioSeoSection";
import { StudioWorkspace } from "@/components/StudioWorkspace";
import { buildHomeMetadata } from "@/lib/seo";

export const dynamic = "force-static";

export const metadata: Metadata = buildHomeMetadata("en");

export default function EnglishHomePage() {
  return (
    <>
      <SeoStructuredData locale="en" />
      <StudioWorkspace />
      <StudioSeoSection />
    </>
  );
}
