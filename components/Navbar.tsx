"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Coins, Globe, History, LogOut, Sparkles } from "lucide-react";
import { useAuth } from "./AuthProvider";
import { useLanguage } from "./LanguageProvider";
import { VoxoraLogoMark } from "./VoxoraLogo";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { cn } from "@/lib/utils";

export function Navbar() {
  const pathname = usePathname();
  const { user, profile, loading, openAuthModal, signOut } = useAuth();
  const { locale, t, toggleLocale } = useLanguage();

  const navLinks = [
    { href: "/", label: t.nav.studio },
    { href: "/blog", label: t.nav.blog },
    { href: "/pricing", label: t.nav.pricing },
    { href: "/history", label: t.nav.history },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-stone-200/90 bg-[#fafaf8]/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Brand */}
        <div className="flex items-center gap-8">
          <Link
            href="/"
            className="group flex items-center gap-2.5 text-stone-950 transition-opacity hover:opacity-95"
          >
            <VoxoraLogoMark
              size={34}
              className="rounded-[9px] shadow-xs transition-transform duration-200 group-hover:scale-[1.03]"
            />
            <span className="flex items-baseline gap-1">
              <span className="text-[16px] font-bold tracking-tight text-stone-950">
                Voxora<span className="text-teal-800">TTS</span>
              </span>
            </span>
          </Link>

          <nav
            aria-label="Primary navigation"
            className="hidden sm:flex items-center gap-1"
          >
            {navLinks.map((link) => {
              const active =
                pathname === link.href ||
                (link.href !== "/" && pathname?.startsWith(link.href));
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={cn(
                    "rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                    active
                      ? "bg-stone-200/75 text-stone-950"
                      : "text-stone-600 hover:bg-stone-100 hover:text-stone-950"
                  )}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-2">
          {/* Language Switcher (ZH / EN) */}
          <button
            id="lang-toggle-btn"
            type="button"
            onClick={toggleLocale}
            title={t.nav.switchLangTitle}
            aria-label={t.nav.switchLangTitle}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-2.5 text-xs font-medium text-stone-700 shadow-2xs transition-colors hover:border-stone-300 hover:bg-stone-50 hover:text-stone-950 cursor-pointer"
          >
            <Globe className="h-3.5 w-3.5 text-teal-800" />
            <span className={locale === "zh" ? "font-bold text-stone-950" : "text-stone-400"}>
              中
            </span>
            <span className="text-stone-300">/</span>
            <span className={locale === "en" ? "font-bold text-stone-950" : "text-stone-400"}>
              EN
            </span>
          </button>

          {loading ? (
            <div className="h-9 w-28 animate-pulse rounded-lg bg-stone-200/70" />
          ) : user ? (
            <>
              <Link
                href="/pricing"
                className="flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-xs font-medium text-stone-800 shadow-2xs transition-colors hover:border-stone-300 hover:bg-stone-50"
              >
                <Coins className="h-3.5 w-3.5 text-amber-700" />
                <span className="font-mono font-semibold">
                  {profile?.credits_balance ?? 0}
                </span>
                <span className="hidden md:inline text-stone-500">
                  {t.nav.credits}
                </span>
              </Link>

              {profile?.tier === "pro" ? (
                <Link
                  href="/pricing"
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
                className="sm:hidden flex h-8 w-8 items-center justify-center rounded-lg border border-stone-200 bg-white text-stone-700"
                aria-label={t.nav.history}
              >
                <History className="h-4 w-4" />
              </Link>

              <div className="hidden md:flex items-center gap-2 pl-1 text-xs text-stone-600">
                <span className="max-w-[140px] truncate font-medium text-stone-800">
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
                <LogOut className="h-4 w-4" />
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
        className="flex sm:hidden items-center justify-around border-t border-stone-200/70 bg-white/80 px-2 py-1.5"
      >
        {navLinks.map((link) => {
          const active =
            pathname === link.href ||
            (link.href !== "/" && pathname?.startsWith(link.href));
          return (
            <Link
              key={link.href}
              href={link.href}
              className={cn(
                "rounded-md px-3 py-1 text-xs font-medium",
                active ? "bg-stone-200/80 text-stone-950" : "text-stone-600"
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
