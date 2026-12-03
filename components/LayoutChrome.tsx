"use client";

import Link from "next/link";
import { useLanguage } from "./LanguageProvider";
import { VoxoraLogoMark } from "./VoxoraLogo";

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
  const { t } = useLanguage();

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
