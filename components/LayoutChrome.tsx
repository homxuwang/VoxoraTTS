"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Check, Copy, FlaskConical, Mail } from "lucide-react";
import type { AppEnvironment } from "@/lib/env";
import { useLanguage } from "./LanguageProvider";
import { VoxoraLogoMark } from "./VoxoraLogo";

const SUPPORT_EMAIL = "support@voxoratts.com";

export function EnvironmentBanner({
  env,
  productionUrl,
}: {
  env: AppEnvironment;
  productionUrl?: string;
}) {
  const { locale } = useLanguage();
  if (env !== "staging") return null;

  const isZh = locale === "zh";

  return (
    <div
      role="status"
      className="border-b border-amber-500/25 bg-[#16130e] px-4 py-1.5 text-center text-[11px] text-amber-100/90"
    >
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-center gap-x-2.5 gap-y-1">
        <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/35 bg-amber-400/15 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-amber-300">
          <FlaskConical className="h-3 w-3" />
          STAGING
        </span>
        <span>
          {isZh
            ? "当前为测试环境（独立数据库、存储与缓存，不影响生产数据，已禁止搜索引擎收录）"
            : "Staging / Test Environment (isolated database, storage & cache; search indexing disabled)"}
        </span>
        {productionUrl && (
          <a
            href={productionUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-0.5 font-medium text-amber-300 underline decoration-amber-400/50 underline-offset-2 transition-colors hover:text-amber-200"
          >
            {isZh ? "前往生产环境" : "Production"}
            <ArrowUpRight className="h-3 w-3" />
          </a>
        )}
      </div>
    </div>
  );
}

export function PreviewBanner({ show }: { show: boolean }) {
  const { t } = useLanguage();
  if (!show) return null;

  return (
    <div className="border-b border-amber-200/80 bg-amber-50/90 px-4 py-2 text-center text-xs text-amber-950 backdrop-blur-sm">
      <strong>{t.previewBanner.badge}</strong> — {t.previewBanner.desc}{" "}
      <a
        href="https://voxoratts.com"
        target="_blank"
        rel="noopener noreferrer"
        className="font-semibold underline underline-offset-2"
      >
        {t.previewBanner.vercelLink}
      </a>
      .
    </div>
  );
}

export function SiteFooter() {
  const { locale, uiLocale, t, hrefFor } = useLanguage();
  const isZh = locale === "zh";
  const blogHref = uiLocale === "ko" ? "/ko/blog" : hrefFor("/blog");
  const [copiedEmail, setCopiedEmail] = useState(false);

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(SUPPORT_EMAIL);
      setCopiedEmail(true);
      setTimeout(() => setCopiedEmail(false), 2000);
    } catch {
      // Clipboard API unavailable
    }
  };

  return (
    <footer className="mt-20 border-t border-[#e3e6e2] bg-white/75 backdrop-blur-sm">
      {/* Structured Internal SEO & GEO Navigation Matrix */}
      <div className="border-b border-[#ecefe9]">
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-8 px-4 py-9 text-xs text-[#5d6966] sm:grid-cols-4 sm:px-6 lg:px-8">
          <div>
            <p className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#0e1413]">
              {isZh ? "TTS 语音模型" : "TTS Models"}
            </p>
            <ul className="mt-3 space-y-2">
              <li>
                <Link href={hrefFor("/models")} className="transition-colors hover:text-teal-800">
                  {isZh ? "全部模型对比总览" : "All TTS Models"}
                </Link>
              </li>
              <li>
                <Link href={hrefFor("/models/google-chirp-3-hd")} className="transition-colors hover:text-teal-800">
                  Google Chirp 3: HD
                </Link>
              </li>
              <li>
                <Link href={hrefFor("/models/xiaomi-mimo-v2-5-tts")} className="transition-colors hover:text-teal-800">
                  {isZh ? "小米 MiMo-V2.5-TTS" : "Xiaomi MiMo-V2.5-TTS"}
                </Link>
              </li>
              <li>
                <Link href={hrefFor("/models/breeze-blue-v2")} className="transition-colors hover:text-teal-800">
                  BreezeBlue v2 (Audio Tags)
                </Link>
              </li>
              <li>
                <Link href={hrefFor("/models/kokoro-tts")} className="transition-colors hover:text-teal-800">
                  Kokoro-82M Open Source
                </Link>
              </li>
              <li>
                <Link href={hrefFor("/models/supertonic-3")} className="transition-colors hover:text-teal-800">
                  {isZh ? "Supertonic 3（31语种本地）" : "Supertonic 3 (31-Lang Local)"}
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <p className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#0e1413]">
              {isZh ? "热门语种配音" : "Voices by Language"}
            </p>
            <ul className="mt-3 space-y-2">
              <li>
                <Link href={hrefFor("/voices")} className="transition-colors hover:text-teal-800">
                  {isZh ? "100+ 全部音色目录" : "All 100+ Voices"}
                </Link>
              </li>
              <li>
                <Link href={hrefFor("/voices/chinese-tts")} className="transition-colors hover:text-teal-800">
                  {isZh ? "中文普通话配音" : "Chinese (Mandarin) TTS"}
                </Link>
              </li>
              <li>
                <Link href={hrefFor("/voices/cantonese-tts")} className="transition-colors hover:text-teal-800">
                  {isZh ? "粤语（广东话）配音" : "Cantonese (yue-HK) TTS"}
                </Link>
              </li>
              <li>
                <Link href={hrefFor("/voices/english-tts")} className="transition-colors hover:text-teal-800">
                  {isZh ? "英语（美/英/澳）配音" : "English (US/UK/AU) TTS"}
                </Link>
              </li>
              <li>
                <Link href={hrefFor("/voices/japanese-tts")} className="transition-colors hover:text-teal-800">
                  {isZh ? "日语 AI 配音" : "Japanese (ja-JP) TTS"}
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <p className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#0e1413]">
              {isZh ? "替代方案与对比" : "Comparisons & Guides"}
            </p>
            <ul className="mt-3 space-y-2">
              <li>
                <Link href={hrefFor("/alternatives/elevenlabs-free-alternative")} className="transition-colors hover:text-teal-800">
                  {isZh ? "ElevenLabs 免费替代对比" : "Free ElevenLabs Alternative"}
                </Link>
              </li>
              <li>
                <Link href={hrefFor("/alternatives/edge-tts-alternative")} className="transition-colors hover:text-teal-800">
                  {isZh ? "Edge-TTS 稳定替代方案" : "Reliable Edge-TTS Alternative"}
                </Link>
              </li>
              <li>
                <Link href={hrefFor("/voices/taiwanese-mandarin-tts")} className="transition-colors hover:text-teal-800">
                  {isZh ? "台湾国语（繁中）配音" : "Taiwanese Mandarin TTS"}
                </Link>
              </li>
              <li>
                <Link href={hrefFor("/voices/korean-tts")} className="transition-colors hover:text-teal-800">
                  {isZh ? "韩语 AI 配音" : "Korean (ko-KR) TTS"}
                </Link>
              </li>
              <li>
                <Link href={hrefFor("/voices/european-tts")} className="transition-colors hover:text-teal-800">
                  {isZh ? "法 / 德 / 西欧语配音" : "French, German & Spanish TTS"}
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <p className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#0e1413]">
              {isZh ? "产品与资源" : "Product & Resources"}
            </p>
            <ul className="mt-3 space-y-2">
              <li>
                <Link href={blogHref} className="transition-colors hover:text-teal-800">
                  {t.footer.blog}
                </Link>
              </li>
              <li>
                <Link href={hrefFor("/pricing")} className="transition-colors hover:text-teal-800">
                  {t.footer.pricing}
                </Link>
              </li>
              <li>
                <a href="/feed.xml" className="transition-colors hover:text-teal-800">
                  RSS Feed (/feed.xml)
                </a>
              </li>
              <li>
                <a href="/llms.txt" className="transition-colors hover:text-teal-800">
                  AI Reference (/llms.txt)
                </a>
              </li>
              <li>
                <Link href={isZh ? "/en" : "/"} className="transition-colors hover:text-teal-800">
                  {isZh ? "English Version (/en)" : "中文版 (/)"}
                </Link>
              </li>
            </ul>
          </div>
        </div>
      </div>

      <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-7 text-xs text-[#636f6c] sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <p className="flex items-center gap-2.5">
          <VoxoraLogoMark size={22} className="rounded-[6px] shadow-2xs" />
          <span>
            © {new Date().getFullYear()}{" "}
            <strong className="font-semibold text-[#0e1413]">VoxoraTTS</strong>{" "}
            {t.footer.by}{" "}
            <a
              href="https://github.com/homxuwang"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-[#2c3634] transition-colors hover:text-[#0e1413]"
            >
              homxuwang
            </a>{" "}
            · {t.footer.license}
          </span>
        </p>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <Link
            href={hrefFor("/")}
            className="transition-colors hover:text-[#0e1413]"
          >
            {t.footer.studio}
          </Link>
          <Link
            href={blogHref}
            className="transition-colors hover:text-[#0e1413]"
          >
            {t.footer.blog}
          </Link>
          <Link
            href={hrefFor("/pricing")}
            className="transition-colors hover:text-[#0e1413]"
          >
            {t.footer.pricing}
          </Link>
          <Link
            href="/history"
            className="transition-colors hover:text-[#0e1413]"
          >
            {t.footer.history}
          </Link>
          <Link
            href={hrefFor("/privacy")}
            className="transition-colors hover:text-[#0e1413]"
          >
            {t.footer.privacy}
          </Link>
          <Link
            href={hrefFor("/terms")}
            className="transition-colors hover:text-[#0e1413]"
          >
            {t.footer.terms}
          </Link>

          <span className="inline-flex items-center gap-1 rounded-full border border-[#dfe4df] bg-[#f8f9f8] px-2.5 py-1 text-[#2b3533] shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]">
            <a
              href={`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(
                isZh ? "VoxoraTTS 意见反馈与支持" : "VoxoraTTS Feedback & Support"
              )}`}
              title={
                isZh
                  ? "发送邮件到官方反馈邮箱"
                  : "Send feedback to official support email"
              }
              className="inline-flex items-center gap-1.5 font-medium text-[#2b3533] transition-colors hover:text-teal-800"
            >
              <Mail className="h-3.5 w-3.5 text-teal-700" />
              <span>{isZh ? "反馈：" : "Support: "}</span>
              <span className="font-mono text-[11px]">{SUPPORT_EMAIL}</span>
            </a>
            <button
              type="button"
              onClick={() => void handleCopyEmail()}
              title={isZh ? "复制邮箱地址" : "Copy email address"}
              aria-label={isZh ? "复制官方反馈邮箱" : "Copy support email"}
              className="ml-0.5 inline-flex h-4 w-4 items-center justify-center rounded text-[#818c89] transition-colors hover:text-[#0e1413] cursor-pointer"
            >
              {copiedEmail ? (
                <Check className="h-3 w-3 text-emerald-600" />
              ) : (
                <Copy className="h-3 w-3" />
              )}
            </button>
          </span>

          <a
            href="https://github.com/homxuwang/VoxoraTTS"
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium transition-colors hover:text-[#0e1413]"
          >
            GitHub
          </a>
        </div>
      </div>

      {/* Directory Backlinks & Featured Badges */}
      <div className="border-t border-[#ecefe9]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 text-[11px] text-[#7a8683] sm:px-6 lg:px-8">
          <span className="font-medium tracking-wide">
            {isZh ? "收录与推荐" : "Featured on"}
          </span>
          <div className="flex flex-wrap items-center gap-3">
            <a
              href="https://twelve.tools"
              target="_blank"
              rel="noopener"
              title="Featured on Twelve Tools"
              className="inline-flex items-center transition-opacity hover:opacity-85"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="https://twelve.tools/badge1-light.svg"
                alt="Featured on Twelve Tools"
                width={148}
                height={40}
                loading="lazy"
                className="h-10 w-auto"
              />
            </a>
            <a
              href="https://peerpush.com/"
              target="_blank"
              rel="noopener"
              title="Listed on PeerPush"
              className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-[#e2e6e1] bg-[#fafbfa] px-3 text-[11.5px] font-medium text-[#2c3634] shadow-2xs transition-colors hover:border-[#cfd6cf] hover:bg-white hover:text-[#0e1413]"
            >
              <span>PeerPush</span>
              <ArrowUpRight className="h-3.5 w-3.5 text-[#7a8683]" />
            </a>
            <span
              style={{
                display: "inline-block",
                textAlign: "center",
                fontFamily: "system-ui, sans-serif",
                lineHeight: 1,
              }}
            >
              <a
                href="https://tools.launchllama.co/products/voxoratts"
                target="_blank"
                rel="noopener noreferrer"
                style={{ display: "block", lineHeight: 0 }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="https://tools.launchllama.co/featured-badge.png?v=2"
                  alt="Launch Llama Tools"
                  width={200}
                  height={52}
                  loading="lazy"
                  style={{
                    display: "block",
                    border: 0,
                    height: "40px",
                    width: "auto",
                  }}
                />
              </a>
              <a
                href="https://launchmcp.co/?utm_source=badge&utm_medium=referral"
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  display: "block",
                  marginTop: "-2px",
                  paddingTop: 0,
                  fontSize: "7px",
                  fontWeight: 600,
                  color: "#888",
                  textDecoration: "none",
                  lineHeight: 1,
                  letterSpacing: "0.02em",
                }}
              >
                Launch MCP
              </a>
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}
