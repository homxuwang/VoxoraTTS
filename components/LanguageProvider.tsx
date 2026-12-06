"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  DICTIONARIES,
  LOCALE_STORAGE_KEY,
  type Dictionary,
  type Locale,
} from "@/lib/i18n";
import {
  isEnglishPathname,
  isLocalizedPublicPath,
  localizePath,
} from "@/lib/seo";

interface LanguageContextValue {
  locale: Locale;
  t: Dictionary;
  setLocale: (next: Locale) => void;
  toggleLocale: () => void;
  hrefFor: (path: string) => string;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || "/";
  const router = useRouter();

  const isPublicLocalized = isLocalizedPublicPath(pathname);
  const routeLocale: Locale = isEnglishPathname(pathname) ? "en" : "zh";

  // Private routes (/history, /admin) fall back to persisted client preference;
  // public SEO routes bind strictly to URL locale for SSR/crawler parity.
  const [privateLocale, setPrivateLocale] = useState<Locale>("zh");

  const locale: Locale = isPublicLocalized ? routeLocale : privateLocale;

  useEffect(() => {
    try {
      if (isPublicLocalized) {
        document.documentElement.lang = routeLocale === "zh" ? "zh-CN" : "en";
        window.localStorage.setItem(LOCALE_STORAGE_KEY, routeLocale);
        return;
      }

      const saved = window.localStorage.getItem(LOCALE_STORAGE_KEY);
      if (saved === "zh" || saved === "en") {
        setPrivateLocale(saved);
        document.documentElement.lang = saved === "zh" ? "zh-CN" : "en";
        return;
      }

      const browserLang = navigator.language?.toLowerCase() ?? "";
      const detected: Locale = browserLang.startsWith("zh") ? "zh" : "en";
      setPrivateLocale(detected);
      document.documentElement.lang = detected === "zh" ? "zh-CN" : "en";
    } catch {
      // Ignore storage errors in restricted browser contexts
    }
  }, [isPublicLocalized, routeLocale]);

  const setLocale = useCallback(
    (next: Locale) => {
      try {
        window.localStorage.setItem(LOCALE_STORAGE_KEY, next);
        document.documentElement.lang = next === "zh" ? "zh-CN" : "en";
      } catch {
        // Ignore storage errors
      }

      if (isPublicLocalized) {
        const search =
          typeof window !== "undefined" ? window.location.search : "";
        const target = localizePath(`${pathname}${search}`, next);
        if (target !== `${pathname}${search}`) {
          router.push(target);
        }
        return;
      }

      setPrivateLocale(next);
    },
    [isPublicLocalized, pathname, router]
  );

  const toggleLocale = useCallback(() => {
    setLocale(locale === "zh" ? "en" : "zh");
  }, [locale, setLocale]);

  const hrefFor = useCallback(
    (path: string) => localizePath(path, locale),
    [locale]
  );

  const value = useMemo<LanguageContextValue>(
    () => ({
      locale,
      t: DICTIONARIES[locale],
      setLocale,
      toggleLocale,
      hrefFor,
    }),
    [locale, setLocale, toggleLocale, hrefFor]
  );

  return (
    <LanguageContext.Provider value={value}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error("useLanguage must be used within a LanguageProvider.");
  }
  return ctx;
}
