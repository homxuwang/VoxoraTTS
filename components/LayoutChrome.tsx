"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, Copy, Mail } from "lucide-react";
import { useLanguage } from "./LanguageProvider";
import { VoxoraLogoMark } from "./VoxoraLogo";

const SUPPORT_EMAIL = "support@voxoratts.com";

export function PreviewBanner({ show }: { show: boolean }) {
  const { t } = useLanguage();
  if (!show) return null;

  return (
    <div className="border-b border-amber-200/90 bg-amber-50/90 px-4 py-2 text-center text-xs text-amber-950">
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
  const { locale, t } = useLanguage();
  const isZh = locale === "zh";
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
    <footer className="mt-16 border-t border-stone-200/80 bg-white/60">
      <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-6 text-xs text-stone-500 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <p className="flex items-center gap-2">
          <VoxoraLogoMark size={20} className="rounded-[5px]" />
          <span>
            © {new Date().getFullYear()} VoxoraTTS {t.footer.by}{" "}
            <a
              href="https://github.com/homxuwang"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-stone-700 hover:text-stone-950"
            >
              homxuwang
            </a>{" "}
            · {t.footer.license}
          </span>
        </p>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <Link href="/" className="hover:text-stone-900">
            {t.footer.studio}
          </Link>
          <Link href="/blog" className="hover:text-stone-900">
            {t.footer.blog}
          </Link>
          <Link href="/pricing" className="hover:text-stone-900">
            {t.footer.pricing}
          </Link>
          <Link href="/history" className="hover:text-stone-900">
            {t.footer.history}
          </Link>
          <Link href="/privacy" className="hover:text-stone-900">
            {t.footer.privacy}
          </Link>
          <Link href="/terms" className="hover:text-stone-900">
            {t.footer.terms}
          </Link>
          <span className="inline-flex items-center gap-1 rounded-full border border-stone-200 bg-white px-2.5 py-1 text-stone-700 shadow-2xs">
            <a
              href={`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(
                isZh ? "VoxoraTTS 意见反馈与支持" : "VoxoraTTS Feedback & Support"
              )}`}
              title={
                isZh
                  ? "发送邮件到官方反馈邮箱"
                  : "Send feedback to official support email"
              }
              className="inline-flex items-center gap-1.5 font-medium text-stone-700 transition-colors hover:text-teal-800"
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
              className="ml-0.5 inline-flex h-4 w-4 items-center justify-center rounded text-stone-400 transition-colors hover:text-stone-800 cursor-pointer"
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
            className="hover:text-stone-900"
          >
            GitHub
          </a>
        </div>
      </div>
    </footer>
  );
}
