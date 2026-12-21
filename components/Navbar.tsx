"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import {
  Check,
  ChevronDown,
  Coins,
  Globe,
  History,
  LogOut,
  Shield,
  Sparkles,
} from "lucide-react";
import { useAuth } from "./AuthProvider";
import { useLanguage } from "./LanguageProvider";
import { VoxoraLogoMark } from "./VoxoraLogo";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { UI_LOCALE_OPTIONS } from "@/lib/i18n";
import { stripLocalePrefix } from "@/lib/seo";
import { cn } from "@/lib/utils";

export function Navbar() {
  const pathname = usePathname() || "/";
  const basePathname = stripLocalePrefix(pathname);
  const { user, profile, isAdmin, loading, openAuthModal, signOut } = useAuth();
  const { locale, uiLocale, t, setUILocale, hrefFor } = useLanguage();

  const currentLangOption =
    UI_LOCALE_OPTIONS.find((opt) => opt.code === uiLocale) ??
    UI_LOCALE_OPTIONS[0];

  const navLinks = [
    { baseHref: "/", href: hrefFor("/"), label: t.nav.studio },
    {
      baseHref: "/voices",
      href: hrefFor("/voices"),
      label: t.nav.voices,
    },
    {
      baseHref: "/models",
      href: hrefFor("/models"),
      label: t.nav.models,
    },
    {
      baseHref: "/blog",
      href: uiLocale === "ko" ? "/ko/blog" : hrefFor("/blog"),
      label: t.nav.blog,
    },
    {
      baseHref: "/dubbing",
      href: "/dubbing",
      label: locale === "zh" ? "跨境配音包" : "Dubbing Pack",
    },
    { baseHref: "/pricing", href: hrefFor("/pricing"), label: t.nav.pricing },
    { baseHref: "/history", href: "/history", label: t.nav.history },
    ...(isAdmin
      ? [
          {
            baseHref: "/admin",
            href: "/admin",
            label: locale === "zh" ? "管理后台" : "Admin",
            isAdminLink: true,
          },
        ]
      : []),
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-[#e3e6e2]/90 bg-[#f6f7f5]/82 backdrop-blur-xl supports-[backdrop-filter]:bg-[#f6f7f5]/72">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Brand & Primary Navigation */}
        <div className="flex items-center gap-6">
          <Link
            href={hrefFor("/")}
            className="group flex items-center gap-2.5 text-[#0e1413] transition-opacity"
          >
            <VoxoraLogoMark
              size={34}
              className="rounded-[10px] shadow-[0_2px_10px_-2px_rgba(11,31,30,0.45)] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.04]"
            />
            <span className="flex items-baseline gap-1.5">
              <span className="text-[16px] font-bold tracking-[-0.025em] text-[#0e1413]">
                Voxora<span className="text-teal-700">TTS</span>
              </span>
              <span className="hidden lg:inline-block rounded bg-[#e8ece8] px-1.5 py-0.5 font-mono text-[9.5px] font-medium uppercase tracking-wider text-[#55615e]">
                Studio
              </span>
            </span>
          </Link>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-0.5 rounded-xl border border-[#e3e6e2]/90 bg-white/75 p-1 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]"
          >
            {navLinks.map((link) => {
              const active =
                basePathname === link.baseHref ||
                (link.baseHref !== "/" &&
                  basePathname.startsWith(`${link.baseHref}/`)) ||
                (link.baseHref === "/blog" &&
                  (pathname === "/ko/blog" || pathname.startsWith("/ko/blog/")));
              return (
                <Link
                  key={link.baseHref}
                  href={link.href}
                  className={cn(
                    "relative inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[13px] font-medium transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]",
                    active
                      ? "bg-[#0e1b1a] text-white shadow-[0_1px_4px_rgba(14,27,26,0.22)]"
                      : "text-[#515d5a] hover:bg-[#eef1ee] hover:text-[#0e1413]"
                  )}
                >
                  {"isAdminLink" in link && link.isAdminLink && (
                    <Shield className="h-3.5 w-3.5 text-teal-600" />
                  )}
                  {link.label}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Right Telemetry & Account Controls */}
        <div className="flex items-center gap-2">
          {/* 7-Language International Switcher */}
          <DropdownMenu.Root>
            <DropdownMenu.Trigger asChild>
              <button
                id="lang-toggle-btn"
                type="button"
                title={t.nav.switchLangTitle}
                aria-label={t.nav.switchLangTitle}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#dfe3de] bg-white px-2.5 text-[11.5px] font-medium text-[#1b2422] shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_1px_2px_rgba(14,20,19,0.03)] transition-colors hover:border-[#c6cdc7] hover:bg-[#f9faf9] cursor-pointer"
              >
                <Globe className="h-3.5 w-3.5 text-teal-700" />
                <span>{currentLangOption.shortLabel}</span>
                <ChevronDown className="h-3 w-3 text-[#7a8683]" />
              </button>
            </DropdownMenu.Trigger>
            <DropdownMenu.Portal>
              <DropdownMenu.Content
                align="end"
                sideOffset={6}
                className="z-50 min-w-[144px] rounded-xl border border-[#dfe3de] bg-white p-1 shadow-[0_12px_32px_-8px_rgba(14,20,19,0.16)]"
              >
                {UI_LOCALE_OPTIONS.map((opt) => {
                  const selected = opt.code === uiLocale;
                  return (
                    <DropdownMenu.Item
                      key={opt.code}
                      onSelect={() => setUILocale(opt.code)}
                      className={cn(
                        "flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-xs outline-none transition-colors cursor-pointer",
                        selected
                          ? "bg-[#edf2ef] font-semibold text-[#0e1413]"
                          : "text-[#424e4b] hover:bg-[#f4f6f4] hover:text-[#0e1413]"
                      )}
                    >
                      <span>{opt.nativeLabel}</span>
                      {selected && (
                        <Check className="h-3.5 w-3.5 text-teal-700" />
                      )}
                    </DropdownMenu.Item>
                  );
                })}
              </DropdownMenu.Content>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>

          {loading ? (
            <div className="h-8 w-28 animate-pulse rounded-lg bg-[#e5e8e4]" />
          ) : user ? (
            <>
              <Link
                href={hrefFor("/pricing")}
                className="flex h-8 items-center gap-1.5 rounded-lg border border-[#dfe3de] bg-white px-2.5 text-xs font-medium text-[#1b2422] shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_1px_2px_rgba(14,20,19,0.03)] transition-all hover:border-[#c6cdc7] hover:bg-[#f9faf9]"
              >
                <Coins className="h-3.5 w-3.5 text-amber-600" />
                <span className="font-mono font-semibold tabular-nums">
                  {profile?.credits_balance ?? 0}
                </span>
                <span className="hidden lg:inline text-[#6a7673]">
                  {t.nav.credits}
                </span>
              </Link>

              {profile?.tier === "pro" ? (
                <Link
                  href={hrefFor("/pricing")}
                  title={
                    locale === "zh"
                      ? "管理或退订月度会员"
                      : "Manage or cancel monthly plan"
                  }
                  className="hidden sm:inline-flex transition-opacity hover:opacity-85"
                >
                  <Badge variant="pro">
                    <Sparkles className="h-3 w-3" />
                    {t.nav.proBadge}
                  </Badge>
                </Link>
              ) : (
                <Badge variant="free" className="hidden sm:inline-flex">
                  {t.nav.freeBadge}
                </Badge>
              )}

              <Link
                href="/history"
                className="md:hidden flex h-8 w-8 items-center justify-center rounded-lg border border-[#dfe3de] bg-white text-[#34403d]"
                aria-label={t.nav.history}
              >
                <History className="h-4 w-4" />
              </Link>

              <div className="hidden lg:flex items-center gap-2 pl-1 text-xs text-[#5d6865]">
                <span className="max-w-[140px] truncate font-medium text-[#1b2422]">
                  {profile?.full_name || user.email}
                </span>
              </div>

              <Button
                variant="ghost"
                size="sm"
                onClick={() => void signOut()}
                aria-label={t.nav.signOut}
                title={t.nav.signOut}
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{t.nav.signOut}</span>
              </Button>
            </>
          ) : (
            <>
              <Button
                id="nav-signin-btn"
                size="sm"
                variant="outline"
                onClick={() => openAuthModal("login", pathname)}
              >
                {t.nav.signInGoogle}
              </Button>
              <Button
                id="nav-register-btn"
                size="sm"
                variant="default"
                onClick={() => openAuthModal("register", pathname)}
              >
                {t.nav.registerBtn}
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Mobile Navigation Strip */}
      <nav
        aria-label="Mobile navigation"
        className="flex md:hidden items-center justify-around overflow-x-auto border-t border-[#e3e6e2]/80 bg-white/85 px-2 py-1.5 backdrop-blur-md"
      >
        {navLinks.map((link) => {
          const active =
            basePathname === link.baseHref ||
            (link.baseHref !== "/" &&
              basePathname.startsWith(`${link.baseHref}/`));
          return (
            <Link
              key={link.baseHref}
              href={link.href}
              className={cn(
                "shrink-0 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors",
                active
                  ? "bg-[#0e1b1a] text-white"
                  : "text-[#515d5a] hover:text-[#0e1413]"
              )}
            >
              {link.label}
            </Link>
          );
        })}
      </nav>
    </header>
  );
}
