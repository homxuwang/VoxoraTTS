"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Coins, History, LogOut, Sparkles, Volume2 } from "lucide-react";
import { useAuth } from "./AuthProvider";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { cn } from "@/lib/utils";

const NAV_LINKS = [
  { href: "/", label: "Studio" },
  { href: "/pricing", label: "Pricing" },
  { href: "/history", label: "History" },
];

export function Navbar() {
  const pathname = usePathname();
  const { user, profile, loading, signInWithGoogle, signOut } = useAuth();

  return (
    <header className="sticky top-0 z-40 border-b border-stone-200/90 bg-[#fafaf8]/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Brand */}
        <div className="flex items-center gap-8">
          <Link
            href="/"
            className="flex items-center gap-2.5 text-stone-950 transition-opacity hover:opacity-85"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-800 text-white shadow-xs">
              <Volume2 className="h-4 w-4" />
            </span>
            <span className="text-base font-bold tracking-tight">
              Voxora<span className="text-teal-800">TTS</span>
            </span>
          </Link>

          <nav aria-label="Primary navigation" className="hidden sm:flex items-center gap-1">
            {NAV_LINKS.map((link) => {
              const active = pathname === link.href;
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
        <div className="flex items-center gap-2.5">
          {loading ? (
            <div className="h-9 w-28 animate-pulse rounded-lg bg-stone-200/70" />
          ) : user ? (
            <>
              <Link
                href="/pricing"
                className="flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-xs font-medium text-stone-800 shadow-2xs transition-colors hover:border-stone-300 hover:bg-stone-50"
                title="View credits and top up"
              >
                <Coins className="h-3.5 w-3.5 text-amber-700" />
                <span className="font-mono font-semibold">
                  {profile?.credits_balance ?? 0}
                </span>
                <span className="hidden md:inline text-stone-500">credits</span>
              </Link>

              {profile?.tier === "pro" ? (
                <Badge variant="pro" className="hidden sm:inline-flex">
                  <Sparkles className="h-3 w-3" />
                  Pro
                </Badge>
              ) : (
                <Badge variant="free" className="hidden sm:inline-flex">
                  Free
                </Badge>
              )}

              <Link
                href="/history"
                className="sm:hidden flex h-9 w-9 items-center justify-center rounded-lg border border-stone-200 bg-white text-stone-700"
                aria-label="History"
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
                aria-label="Sign out"
                title="Sign out"
              >
                <LogOut className="h-4 w-4" />
                <span className="hidden sm:inline">Sign out</span>
              </Button>
            </>
          ) : (
            <>
              <Link
                href="/pricing"
                className="hidden sm:inline-flex text-xs font-medium text-stone-600 hover:text-stone-950 px-2 py-1"
              >
                100 free trial credits
              </Link>
              <Button
                id="nav-google-signin"
                size="sm"
                variant="default"
                onClick={() => void signInWithGoogle(pathname)}
              >
                Sign in with Google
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
        {NAV_LINKS.map((link) => {
          const active = pathname === link.href;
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
