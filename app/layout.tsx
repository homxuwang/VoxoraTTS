import type { Metadata } from "next";
import { JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import Link from "next/link";
import Script from "next/script";
import { AuthProvider } from "@/components/AuthProvider";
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
      lang="en"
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

        <AuthProvider initialUser={initialUser} initialProfile={initialProfile}>
          {isStaticPreview && (
            <div className="border-b border-amber-200/90 bg-amber-50/90 px-4 py-2 text-center text-xs text-amber-950">
              <strong>GitHub Pages Static UI Preview</strong> — Interactive
              demo mode active. Full backend synthesis (Google Cloud TTS,
              BreezeBlue API, Supabase, Stripe &amp; Cloudflare R2) runs when
              deployed on{" "}
              <a
                href="https://github.com/homxuwang/VoxoraTTS#deploying-to-vercel"
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold underline underline-offset-2"
              >
                Vercel
              </a>
              .
            </div>
          )}
          <Navbar />
          <main className="flex-1">{children}</main>
          <footer className="mt-16 border-t border-stone-200/80 bg-white/60">
            <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-6 text-xs text-stone-500 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
              <p>
                © {new Date().getFullYear()} VoxoraTTS by{" "}
                <a
                  href="https://github.com/homxuwang"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium text-stone-700 hover:text-stone-950"
                >
                  homxuwang
                </a>{" "}
                · Apache-2.0 License
              </p>
              <div className="flex items-center gap-5">
                <Link href="/" className="hover:text-stone-900">
                  Studio
                </Link>
                <Link href="/pricing" className="hover:text-stone-900">
                  Pricing
                </Link>
                <Link href="/history" className="hover:text-stone-900">
                  History
                </Link>
                <a
                  href="https://github.com/homxuwang/VoxoraTTS"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-stone-900"
                >
                  GitHub
                </a>
              </div>
            </div>
          </footer>
        </AuthProvider>
      </body>
    </html>
  );
}
