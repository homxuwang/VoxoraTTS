import { SeoStructuredData } from "@/components/SeoStructuredData";
import { StudioSeoSection } from "@/components/StudioSeoSection";
import { StudioWorkspace } from "@/components/StudioWorkspace";

export default function HomePage() {
  return (
    <>
      <SeoStructuredData />
      <StudioWorkspace />
      <StudioSeoSection />
    </>
  );
}
