import type { Metadata } from "next";
import { JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import { AdSenseLoader } from "@/components/AdSenseLoader";
import { AuthProvider } from "@/components/AuthProvider";
import { ClientErrorMonitor } from "@/components/ClientErrorMonitor";
import { GoogleAnalytics } from "@/components/GoogleAnalytics";
import { LanguageProvider } from "@/components/LanguageProvider";
import {
  EnvironmentBanner,
  PreviewBanner,
  SiteFooter,
} from "@/components/LayoutChrome";
import { Navbar } from "@/components/Navbar";
import {
  getAppEnvironment,
  getProductionSiteUrl,
  isStagingEnv,
  shouldAllowIndexing,
} from "@/lib/env";
import { getSiteUrl, SITE_KEYWORDS, SITE_NAME } from "@/lib/seo";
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

const siteUrl = getSiteUrl();
const allowIndexing = shouldAllowIndexing();
const isStagingBuild = isStagingEnv();

const googleVerification = process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION?.trim();
const bingVerification = process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION?.trim();
const baiduVerification = process.env.NEXT_PUBLIC_BAIDU_SITE_VERIFICATION?.trim();

const verificationOther: Record<string, string> = {};
if (bingVerification) {
  verificationOther["msvalidate.01"] = bingVerification;
}
if (baiduVerification) {
  verificationOther["baidu-site-verification"] = baiduVerification;
}

const verificationMetadata: Metadata["verification"] | undefined =
  googleVerification || Object.keys(verificationOther).length > 0
    ? {
        ...(googleVerification ? { google: googleVerification } : {}),
        ...(Object.keys(verificationOther).length > 0
          ? { other: verificationOther }
          : {}),
      }
    : undefined;

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: isStagingBuild
      ? "[Staging] VoxoraTTS — 测试环境 | AI Text-to-Speech Studio"
      : "VoxoraTTS — 免费本地离线 & 云端多模型 AI 语音合成工作室（31+ 语种）",
    template: isStagingBuild ? "[Staging] %s | VoxoraTTS" : "%s | VoxoraTTS",
  },
  description:
    "聚合多模型 AI 语音合成：免登录浏览器本地 Supertonic 3（31 语种、3,000 字、44.1 kHz WAV）与 Kokoro-82M（8 款英音、3,000 字、24 kHz WAV）；免费登录即用 Google Chirp 3: HD / Neural2 / WaveNet（500–800 字 MP3）；收费小米 MiMo-V2.5 与 BreezeBlue v2（注册赠 100 积分）。",
  keywords: SITE_KEYWORDS,
  authors: [{ name: "homxuwang", url: "https://github.com/homxuwang" }],
  creator: "homxuwang",
  publisher: SITE_NAME,
  ...(verificationMetadata ? { verification: verificationMetadata } : {}),
  alternates: {
    canonical: "/",
    languages: {
      "zh-CN": `${siteUrl}/`,
      "en-US": `${siteUrl}/en`,
      "x-default": `${siteUrl}/en`,
    },
    types: {
      "application/rss+xml": `${siteUrl}/feed.xml`,
    },
  },
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    locale: "zh_CN",
    alternateLocale: ["en_US"],
    url: "/",
    title: "VoxoraTTS — 免费本地离线 & 云端 AI 配音（Supertonic 3 / Kokoro / Chirp 3）",
    description:
      "免登录本地离线 Supertonic 3（31 语种 3,000 字 44.1 kHz WAV）与 Kokoro-82M（3,000 字），免费登录即用 Google Chirp 3: HD / WaveNet（MP3），注册赠 100 积分试用 MiMo-V2.5 与 BreezeBlue v2。",
    images: [
      {
        url: "/og-cover.png",
        width: 1200,
        height: 630,
        type: "image/png",
        alt: "VoxoraTTS — Free Local & Cloud AI Text-to-Speech Studio",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "VoxoraTTS — Free Local & Cloud AI Text-to-Speech Studio",
    description:
      "No-login browser-local Supertonic 3 (31 langs, 3,000 chars WAV) & Kokoro-82M (3,000 chars WAV), plus cloud Google Chirp 3: HD, MiMo-V2.5 & BreezeBlue v2.",
    images: ["/og-cover.png"],
  },
  icons: {
    icon: [
      { url: `${siteUrl}/icon-192.png`, sizes: "192x192", type: "image/png" },
      { url: `${siteUrl}/favicon-48x48.png`, sizes: "48x48", type: "image/png" },
      { url: `${siteUrl}/favicon-32x32.png`, sizes: "32x32", type: "image/png" },
      { url: `${siteUrl}/logo.png`, sizes: "512x512", type: "image/png" },
      { url: `${siteUrl}/favicon.ico`, sizes: "any" },
      { url: `${siteUrl}/logo.svg`, type: "image/svg+xml" },
    ],
    shortcut: [{ url: `${siteUrl}/favicon.ico` }],
    apple: [
      {
        url: `${siteUrl}/apple-touch-icon.png`,
        sizes: "180x180",
        type: "image/png",
      },
    ],
  },
  manifest: `${siteUrl}/site.webmanifest`,
  other: {
    "msapplication-TileImage": `${siteUrl}/icon-192.png`,
  },
  robots: allowIndexing
    ? {
        index: true,
        follow: true,
        googleBot: {
          index: true,
          follow: true,
          "max-snippet": -1,
          "max-image-preview": "large",
          "max-video-preview": -1,
        },
      }
    : {
        index: false,
        follow: false,
        googleBot: {
          index: false,
          follow: false,
        },
      },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const isStaticPreview = process.env.GITHUB_PAGES === "true";
  const appEnv = getAppEnvironment();
  const prodUrl = getProductionSiteUrl();

  const adsenseClientId = process.env.NEXT_PUBLIC_ADSENSE_CLIENT_ID;
  const canLoadAdsense =
    !isStaticPreview && appEnv === "production" && Boolean(adsenseClientId);

  const gtmId = process.env.NEXT_PUBLIC_GTM_ID?.trim() || "GTM-PJDRF9CB";
  const gaMeasurementId = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID?.trim();
  const canLoadAnalytics =
    !isStaticPreview &&
    appEnv === "production" &&
    Boolean(gtmId || gaMeasurementId);

  return (
    <html
      lang="zh-CN"
      data-app-env={appEnv}
      className={`${plusJakarta.variable} ${jetbrainsMono.variable}`}
    >
      <head>
        <meta property="og:logo" content={`${siteUrl}/logo.png`} />
      </head>
      <body className="min-h-screen flex flex-col bg-[#f6f7f5] text-[#0e1413] antialiased selection:bg-teal-700/15 selection:text-teal-950">
        {canLoadAnalytics && gtmId && (
          <noscript>
            <iframe
              src={`https://www.googletagmanager.com/ns.html?id=${encodeURIComponent(gtmId)}`}
              height="0"
              width="0"
              style={{ display: "none", visibility: "hidden" }}
              title="Google Tag Manager"
            />
          </noscript>
        )}
        <LanguageProvider>
          <AuthProvider>
            <ClientErrorMonitor />
            <GoogleAnalytics
              gtmId={gtmId}
              measurementId={gaMeasurementId}
              enabled={canLoadAnalytics}
            />
            <AdSenseLoader clientId={adsenseClientId} enabled={canLoadAdsense} />
            <EnvironmentBanner env={appEnv} productionUrl={prodUrl} />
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
