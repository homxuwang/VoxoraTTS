import type { Metadata } from "next";
import { JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import Script from "next/script";
import { AuthProvider } from "@/components/AuthProvider";
import { LanguageProvider } from "@/components/LanguageProvider";
import { PreviewBanner, SiteFooter } from "@/components/LayoutChrome";
import { Navbar } from "@/components/Navbar";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Profile } from "@/types/database";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-plus-jakarta",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "VoxoraTTS — Dual-Engine AI Text-to-Speech Studio",
    template: "%s | VoxoraTTS",
  },
  description:
    "Production freemium Text-to-Speech SaaS powered by Google Cloud Neural2 (Free Tier) and BreezeBlue Expressive Voices with Audio Tags & Voice Design (Pro Tier).",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const isStaticPreview = process.env.GITHUB_PAGES === "true";

  let initialUser = null;
  let initialProfile: Profile | null = null;

  if (!isStaticPreview) {
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      initialUser = user;

      if (user) {
        const { data } = await supabase
          .from("profiles")
          .select("*")
          .eq("id", user.id)
          .single();
        initialProfile = (data as Profile | null) ?? null;
      }
    }
  }

  const adsenseClientId = process.env.NEXT_PUBLIC_ADSENSE_CLIENT_ID;
  const shouldLoadAdsense =
    !isStaticPreview &&
    Boolean(adsenseClientId) &&
    initialProfile?.tier !== "pro";

  return (
    <html
      lang="zh-CN"
      className={`${plusJakarta.variable} ${jetbrainsMono.variable}`}
    >
      <body className="min-h-screen flex flex-col bg-[#fafaf8] text-[#141413] antialiased">
        {shouldLoadAdsense && (
          <Script
            async
            strategy="afterInteractive"
            src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${adsenseClientId}`}
            crossOrigin="anonymous"
          />
        )}

        <LanguageProvider>
          <AuthProvider initialUser={initialUser} initialProfile={initialProfile}>
            <PreviewBanner show={isStaticPreview} />
            <Navbar />
            <main className="flex-1">{children}</main>
            <SiteFooter />
          </AuthProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
