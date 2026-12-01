"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  Check,
  CheckCircle2,
  Coins,
  Loader2,
  Sparkles,
  XCircle,
} from "lucide-react";
import { PRICING_PLANS, type PlanId } from "@/lib/plans";
import { useAuth } from "./AuthProvider";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { cn } from "@/lib/utils";

const COMPARISON_ROWS = [
  {
    feature: "Synthesis Engine",
    free: "Google Cloud TTS (Standard & Neural2)",
    pro: "BreezeBlue Expressive v2 + Google Cloud",
  },
  {
    feature: "Max Characters per Request",
    free: "500 characters",
    pro: "5,000 characters",
  },
  {
    feature: "Voice Design & Audio Tags",
    free: "Not included",
    pro: "Full instructions + [laughs], [whispers], [sighs]",
  },
  {
    feature: "Advertising Experience",
    free: "Ad-supported (Google AdSense)",
    pro: "100% Ad-Free Studio (with Pro subscription)",
  },
  {
    feature: "CDN Audio Cache Retention",
    free: "7 days (Cloudflare R2 + Redis)",
    pro: "30 days + full cloud history replay",
  },
  {
    feature: "Rate Limits & Anti-Bot",
    free: "Turnstile + 3/min, 10/day anonymous",
    pro: "No Turnstile · Priority concurrency queue",
  },
];

export function PricingClient() {
  const searchParams = useSearchParams();
  const checkoutStatus = searchParams.get("checkout");
  const { user, profile, signInWithGoogle, refreshProfile } = useAuth();

  const [loadingPlan, setLoadingPlan] = useState<PlanId | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (checkoutStatus === "success") {
      void refreshProfile();
    }
  }, [checkoutStatus, refreshProfile]);

  const handleCheckout = async (planId: PlanId) => {
    setErrorMessage(null);

    if (!user) {
      await signInWithGoogle("/pricing");
      return;
    }

    setLoadingPlan(planId);
    try {
      const response = await fetch("/api/stripe/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planId }),
      });

      const data = await response.json();
      if (!response.ok) {
        setErrorMessage(data.error || "Unable to start Stripe Checkout.");
        return;
      }

      if (data.url) {
        window.location.href = data.url;
      }
    } catch {
      setErrorMessage("Network error while creating Stripe Checkout session.");
    } finally {
      setLoadingPlan(null);
    }
  };

  const orderedPlans: PlanId[] = ["credits_500", "pro_monthly", "credits_2000"];

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Checkout Feedback Banners */}
      {checkoutStatus === "success" && (
        <div className="mb-8 flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3.5 text-sm text-emerald-900">
          <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-700" />
          <div>
            <p className="font-semibold">Payment confirmed!</p>
            <p className="text-xs text-emerald-800">
              Your Pro credits are being added to your balance via Stripe
              webhook. Current balance:{" "}
              <span className="font-mono font-semibold">
                {profile?.credits_balance ?? 0} credits
              </span>
              .
            </p>
          </div>
        </div>
      )}

      {checkoutStatus === "canceled" && (
        <div className="mb-8 flex items-center gap-3 rounded-xl border border-stone-200 bg-stone-100 px-4 py-3 text-sm text-stone-700">
          <XCircle className="h-5 w-5 shrink-0 text-stone-500" />
          <span>Checkout was canceled. No charges were made.</span>
        </div>
      )}

      {/* Header */}
      <div className="mx-auto max-w-2xl text-center">
        <h1 className="text-3xl font-bold tracking-tight text-stone-950 sm:text-4xl">
          Transparent Dual-Engine Pricing
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-stone-600 sm:text-base">
          Start free with Google Cloud voices. Upgrade with flexible credit packs
          or an ad-free Pro Studio subscription for BreezeBlue expressive speech.
          Every new account receives{" "}
          <strong className="font-semibold text-stone-900">
            100 free trial credits
          </strong>
          .
        </p>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="mx-auto mt-6 max-w-xl rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-center text-xs text-red-800"
        >
          {errorMessage}
        </div>
      )}

      {/* Stripe Checkout Plans */}
      <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
        {orderedPlans.map((planId) => {
          const plan = PRICING_PLANS[planId];
          const isProSub = plan.id === "pro_monthly";
          const isBusy = loadingPlan === planId;

          return (
            <div
              key={plan.id}
              className={cn(
                "studio-surface flex flex-col justify-between rounded-2xl p-6 transition-transform",
                isProSub && "border-amber-700/50 bg-[#fffdf9] ring-1 ring-amber-700/15"
              )}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-lg font-bold text-stone-950">
                    {plan.name}
                  </h2>
                  {plan.badge && (
                    <Badge variant={isProSub ? "pro" : "free"}>
                      {isProSub && <Sparkles className="h-3 w-3" />}
                      {plan.badge}
                    </Badge>
                  )}
                </div>

                <p className="mt-2 text-xs leading-relaxed text-stone-600">
                  {plan.tagline}
                </p>

                <div className="mt-5 flex items-baseline gap-1.5">
                  <span className="text-4xl font-bold tracking-tight text-stone-950">
                    {plan.priceDisplay}
                  </span>
                  <span className="text-xs font-medium text-stone-500">
                    {plan.billingCycle === "monthly" ? "/ month" : "one-time"}
                  </span>
                </div>

                <div className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-stone-100 px-2.5 py-1 font-mono text-xs font-semibold text-stone-800">
                  <Coins className="h-3.5 w-3.5 text-amber-700" />
                  {plan.credits.toLocaleString()} credits
                  {plan.billingCycle === "monthly" ? " / mo" : ""}
                </div>

                <ul className="mt-6 space-y-2.5 text-xs text-stone-700">
                  {plan.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal-700" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <Button
                id={`checkout-${plan.id}`}
                type="button"
                size="lg"
                variant={isProSub ? "pro" : "default"}
                onClick={() => void handleCheckout(plan.id)}
                disabled={loadingPlan !== null}
                className="mt-7 w-full"
              >
                {isBusy ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Redirecting to Stripe...
                  </>
                ) : !user ? (
                  "Sign in & Purchase"
                ) : isProSub ? (
                  "Subscribe to Pro Studio"
                ) : (
                  `Buy ${plan.credits.toLocaleString()} Credits`
                )}
              </Button>
            </div>
          );
        })}
      </div>

      {/* Billing Formula Transparency Card */}
      <div className="mt-10 rounded-2xl border border-stone-200 bg-stone-100/70 p-6">
        <h3 className="text-sm font-semibold text-stone-950">
          How BreezeBlue Weighted Credits Work
        </h3>
        <div className="mt-3 grid grid-cols-1 gap-4 text-xs text-stone-600 sm:grid-cols-3">
          <div className="rounded-xl border border-stone-200 bg-white p-3.5">
            <p className="font-mono font-semibold text-stone-900">
              CJK Characters = 2 units
            </p>
            <p className="mt-1">
              Han ideographs (Chinese), Hiragana/Katakana, and Hangul count as 2
              billable units each.
            </p>
          </div>
          <div className="rounded-xl border border-stone-200 bg-white p-3.5">
            <p className="font-mono font-semibold text-stone-900">
              Latin & Symbols = 1 unit
            </p>
            <p className="mt-1">
              English letters, digits, spaces, punctuation, and emoji count as 1
              billable unit each.
            </p>
          </div>
          <div className="rounded-xl border border-stone-200 bg-white p-3.5">
            <p className="font-mono font-semibold text-stone-900">
              credits = ceil(units / 10)
            </p>
            <p className="mt-1">
              Zero credits charged on CDN cache hits, and automatic atomic
              refunds if an upstream job ever fails.
            </p>
          </div>
        </div>
      </div>

      {/* Free vs Pro Comparison Table */}
      <div className="mt-12">
        <h2 className="text-xl font-bold tracking-tight text-stone-950">
          Free Tier vs. Pro Tier Comparison
        </h2>

        <div className="studio-surface mt-4 overflow-hidden rounded-2xl">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-stone-200 bg-stone-50">
                  <th className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wider text-stone-500">
                    Capability
                  </th>
                  <th className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wider text-teal-800">
                    Free Tier
                  </th>
                  <th className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wider text-amber-800">
                    Pro Tier
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-200/80 text-xs sm:text-sm">
                {COMPARISON_ROWS.map((row) => (
                  <tr key={row.feature} className="bg-white">
                    <td className="px-5 py-3.5 font-medium text-stone-900">
                      {row.feature}
                    </td>
                    <td className="px-5 py-3.5 text-stone-600">{row.free}</td>
                    <td className="px-5 py-3.5 font-medium text-stone-900">
                      {row.pro}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
