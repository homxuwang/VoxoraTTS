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
  detectBrowserUILocale,
  getDictionary,
  isValidUILocale,
  LOCALE_STORAGE_KEY,
  UI_LOCALE_OPTIONS,
  UI_LOCALE_STORAGE_KEY,
  type Dictionary,
  type Locale,
  type UILocale,
} from "@/lib/i18n";
import {
  isEnglishPathname,
  isKoreanPathname,
  isLocalizedPublicPath,
  localizePath,
} from "@/lib/seo";

const BOT_UA_REGEX =
  /bot|crawl|spider|slurp|bingpreview|facebookexternalhit|twitterbot|linkedinbot|googleother|yandex|baiduspider|duckduckbot/i;

function getHtmlLang(code: UILocale): string {
  return (
    UI_LOCALE_OPTIONS.find((opt) => opt.code === code)?.htmlLang ?? "en"
  );
}

interface LanguageContextValue {
  locale: Locale;
  uiLocale: UILocale;
  t: Dictionary;
  setLocale: (next: Locale) => void;
  setUILocale: (next: UILocale) => void;
  toggleLocale: () => void;
  hrefFor: (path: string) => string;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || "/";
  const router = useRouter();

  const isKoreanRoute = isKoreanPathname(pathname);
  const isPublicLocalized = isLocalizedPublicPath(pathname);
  const routeLocale: Locale =
    isEnglishPathname(pathname) || isKoreanRoute ? "en" : "zh";

  // Private routes (/history, /admin) fall back to persisted client preference;
  // public SEO routes bind strictly to URL locale for SSR/crawler parity.
  const [privateLocale, setPrivateLocale] = useState<Locale>("zh");
  // UI display locale can be one of 7 languages (zh/en/ja/ko/es/fr/de);
  // initialized strictly from URL route so SSR HTML and initial hydration match 100%.
  const [uiLocaleState, setUiLocaleState] = useState<UILocale>(
    isKoreanRoute ? "ko" : routeLocale
  );

  const locale: Locale =
    isPublicLocalized || isKoreanRoute ? routeLocale : privateLocale;
  const uiLocale: UILocale = isKoreanRoute
    ? "ko"
    : locale === "zh"
      ? "zh"
      : uiLocaleState === "zh"
        ? "en"
        : uiLocaleState;

  useEffect(() => {
    try {
      const savedUI = window.localStorage.getItem(UI_LOCALE_STORAGE_KEY);
      const savedRoute = window.localStorage.getItem(LOCALE_STORAGE_KEY);
      const isBot = BOT_UA_REGEX.test(navigator.userAgent || "");

      if (isKoreanRoute) {
        setUiLocaleState("ko");
        document.documentElement.lang = "ko";
        return;
      }

      if (isPublicLocalized) {
        if (routeLocale === "en") {
          const resolvedUI: UILocale =
            isValidUILocale(savedUI) && savedUI !== "zh"
              ? savedUI
              : detectBrowserUILocale(navigator.language) === "zh"
                ? "en"
                : detectBrowserUILocale(navigator.language);
          setUiLocaleState(resolvedUI);
          document.documentElement.lang = getHtmlLang(resolvedUI);
          return;
        }

        // On Chinese root routes (/): if first-time non-Chinese human visitor has no saved preference,
        // automatically route to /en with their native UI language.
        if (!savedUI && !savedRoute && !isBot) {
          const detected = detectBrowserUILocale(navigator.language);
          if (detected !== "zh") {
            window.localStorage.setItem(UI_LOCALE_STORAGE_KEY, detected);
            window.localStorage.setItem(LOCALE_STORAGE_KEY, "en");
            setUiLocaleState(detected);
            document.documentElement.lang = getHtmlLang(detected);
            const search = window.location.search || "";
            router.replace(localizePath(`${pathname}${search}`, "en"));
            return;
          }
        }

        setUiLocaleState("zh");
        document.documentElement.lang = "zh-CN";
        return;
      }

      // Private routes (/history, /admin)
      if (isValidUILocale(savedUI)) {
        const nextRoute: Locale = savedUI === "zh" ? "zh" : "en";
        setPrivateLocale(nextRoute);
        setUiLocaleState(savedUI);
        document.documentElement.lang = getHtmlLang(savedUI);
        return;
      }

      if (savedRoute === "zh" || savedRoute === "en") {
        setPrivateLocale(savedRoute);
        setUiLocaleState(savedRoute);
        document.documentElement.lang = getHtmlLang(savedRoute);
        return;
      }

      const detected = detectBrowserUILocale(navigator.language);
      setPrivateLocale(detected === "zh" ? "zh" : "en");
      setUiLocaleState(detected);
      document.documentElement.lang = getHtmlLang(detected);
    } catch {
      // Ignore storage errors in restricted browser contexts
    }
  }, [isKoreanRoute, isPublicLocalized, pathname, routeLocale, router]);

  const setUILocale = useCallback(
    (next: UILocale) => {
      const targetRouteLocale: Locale = next === "zh" ? "zh" : "en";
      try {
        window.localStorage.setItem(UI_LOCALE_STORAGE_KEY, next);
        window.localStorage.setItem(LOCALE_STORAGE_KEY, targetRouteLocale);
        document.documentElement.lang = getHtmlLang(next);
      } catch {
        // Ignore storage errors
      }

      setUiLocaleState(next);

      if (isKoreanRoute) {
        if (next === "ko") return;
        router.push(next === "zh" ? "/blog" : "/en/blog");
        return;
      }

      if (next === "ko" && (pathname === "/blog" || pathname === "/en/blog")) {
        router.push("/ko/blog");
        return;
      }

      if (isPublicLocalized) {
        const search =
          typeof window !== "undefined" ? window.location.search : "";
        const target = localizePath(`${pathname}${search}`, targetRouteLocale);
        if (target !== `${pathname}${search}`) {
          router.push(target);
        }
        return;
      }

      setPrivateLocale(targetRouteLocale);
    },
    [isKoreanRoute, isPublicLocalized, pathname, router]
  );

  const setLocale = useCallback(
    (next: Locale) => {
      setUILocale(next);
    },
    [setUILocale]
  );

  const toggleLocale = useCallback(() => {
    setUILocale(locale === "zh" ? "en" : "zh");
  }, [locale, setUILocale]);

  const hrefFor = useCallback(
    (path: string) => localizePath(path, locale),
    [locale]
  );

  const value = useMemo<LanguageContextValue>(
    () => ({
      locale,
      uiLocale,
      t: getDictionary(uiLocale),
      setLocale,
      setUILocale,
      toggleLocale,
      hrefFor,
    }),
    [locale, uiLocale, setLocale, setUILocale, toggleLocale, hrefFor]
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
