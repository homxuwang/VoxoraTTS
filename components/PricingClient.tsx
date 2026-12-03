"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Coins,
  Gift,
  Loader2,
  Sparkles,
  XCircle,
} from "lucide-react";
import { PRICING_PLANS, type PlanId } from "@/lib/plans";
import { useAuth } from "./AuthProvider";
import { useLanguage } from "./LanguageProvider";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { cn } from "@/lib/utils";

export function PricingClient() {
  const searchParams = useSearchParams();
  const checkoutStatus = searchParams.get("checkout");
  const { user, profile, openAuthModal, refreshProfile } = useAuth();
  const { locale, t } = useLanguage();
  const isZh = locale === "zh";

  const [loadingPlan, setLoadingPlan] = useState<PlanId | null>(null);
  const [openingPortal, setOpeningPortal] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (checkoutStatus === "success") {
      void refreshProfile();
    }
  }, [checkoutStatus, refreshProfile]);

  const handleOpenBillingPortal = async () => {
    setErrorMessage(null);
    setOpeningPortal(true);
    try {
      const response = await fetch("/api/stripe/portal", {
        method: "POST",
      });
      const data = await response.json();
      if (!response.ok) {
        setErrorMessage(
          data.error ||
            (isZh
              ? "暂时无法打开订阅与账单管理页面。"
              : "Unable to open billing portal.")
        );
        return;
      }
      if (data.url) {
        window.location.href = data.url;
      }
    } catch {
      setErrorMessage(
        isZh
          ? "网络错误，无法打开账单管理页面。"
          : "Network error while opening billing portal."
      );
    } finally {
      setOpeningPortal(false);
    }
  };

  const handleCheckout = async (planId: PlanId) => {
    setErrorMessage(null);

    if (!user) {
      openAuthModal("register", "/pricing");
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

  const paidPlans: PlanId[] = ["credits_500", "pro_monthly", "credits_2000"];

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Checkout Feedback Banners */}
      {checkoutStatus === "success" && (
        <div className="mb-8 flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3.5 text-sm text-emerald-900">
          <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-700" />
          <div>
            <p className="font-semibold">{t.pricing.checkoutSuccessTitle}</p>
            <p className="text-xs text-emerald-800">
              {t.pricing.checkoutSuccessDesc(profile?.credits_balance ?? 0)}
            </p>
          </div>
        </div>
      )}

      {checkoutStatus === "canceled" && (
        <div className="mb-8 flex items-center gap-3 rounded-xl border border-stone-200 bg-stone-100 px-4 py-3 text-sm text-stone-700">
          <XCircle className="h-5 w-5 shrink-0 text-stone-500" />
          <span>{t.pricing.checkoutCanceled}</span>
        </div>
      )}

      {/* Header */}
      <div className="mx-auto max-w-2xl text-center">
        <h1 className="text-3xl font-bold tracking-tight text-stone-950 sm:text-4xl">
          {t.pricing.title}
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-stone-600 sm:text-base">
          {t.pricing.subtitlePrefix}
          <strong className="font-semibold text-stone-950">
            {t.pricing.subtitleStrong}
          </strong>
          {t.pricing.subtitleSuffix}
        </p>

        {profile?.stripe_customer_id && (
          <div className="mt-5 flex justify-center">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={openingPortal}
              onClick={() => void handleOpenBillingPortal()}
            >
              {openingPortal && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {profile.tier === "pro"
                ? isZh
                  ? "管理 / 退订包月与账单"
                  : "Manage / Cancel Plan & Invoices"
                : isZh
                  ? "查看历史账单与发票"
                  : "Billing & Invoices"}
            </Button>
          </div>
        )}
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="mx-auto mt-6 max-w-xl rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-center text-xs text-red-800"
        >
          {errorMessage}
        </div>
      )}

      {/* 4-Column Pricing Grid: Free Lead-Gen Plan + 3 Paid Stripe Plans */}
      <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-4">
        {/* FREE LEAD-GEN PLAN ($0 + 100 Limited Paid Credits) */}
        <div className="studio-surface flex flex-col justify-between rounded-2xl border-teal-700/40 bg-[#f7fbfa] p-6">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-stone-950">
                {t.pricing.freePlan.name}
              </h2>
              <Badge variant="free">
                <Gift className="h-3 w-3" />
                {t.pricing.freePlan.badge}
              </Badge>
            </div>

            <p className="mt-2 text-xs leading-relaxed text-stone-600">
              {t.pricing.freePlan.tagline}
            </p>

            <div className="mt-5 flex items-baseline gap-1.5">
              <span className="text-4xl font-bold tracking-tight text-stone-950">
                {t.pricing.freePlan.priceDisplay}
              </span>
              <span className="text-xs font-medium text-stone-500">
                / {t.pricing.freePlan.cycle}
              </span>
            </div>

            <div className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-teal-200/80 bg-teal-50 px-2.5 py-1 font-mono text-xs font-semibold text-teal-900">
              <Coins className="h-3.5 w-3.5 text-teal-700" />
              {t.pricing.freePlan.creditsChip}
            </div>

            <ul className="mt-6 space-y-2.5 text-xs text-stone-700">
              {t.pricing.freePlan.features.map((feat) => (
                <li key={feat} className="flex items-start gap-2">
                  <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal-700" />
                  <span>{feat}</span>
                </li>
              ))}
            </ul>
          </div>

          {!user ? (
            <Button
              id="claim-free-plan-btn"
              type="button"
              size="lg"
              variant="default"
              onClick={() => openAuthModal("register", "/")}
              className="mt-7 w-full"
            >
              <Gift className="h-4 w-4" />
              {t.pricing.freePlan.ctaGuest}
            </Button>
          ) : profile?.tier === "pro" ? (
            <Button
              type="button"
              size="lg"
              variant="secondary"
              disabled
              className="mt-7 w-full"
            >
              {t.pricing.freePlan.ctaProUser}
            </Button>
          ) : (
            <Button asChild size="lg" variant="outline" className="mt-7 w-full">
              <Link href="/">
                {t.pricing.freePlan.ctaCurrent}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          )}
        </div>

        {/* PAID STRIPE PLANS */}
        {paidPlans.map((planId) => {
          const plan = PRICING_PLANS[planId];
          const copy = t.pricing.plans[planId];
          const isProSub = plan.id === "pro_monthly";
          const isBusy = loadingPlan === planId;

          return (
            <div
              key={plan.id}
              className={cn(
                "studio-surface flex flex-col justify-between rounded-2xl p-6 transition-transform",
                isProSub &&
                  "border-amber-700/50 bg-[#fffdf9] ring-1 ring-amber-700/15"
              )}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-base font-bold text-stone-950">
                    {copy.name}
                  </h2>
                  {copy.badge && (
                    <Badge variant={isProSub ? "pro" : "secondary"}>
                      {isProSub && <Sparkles className="h-3 w-3" />}
                      {copy.badge}
                    </Badge>
                  )}
                </div>

                <p className="mt-2 text-xs leading-relaxed text-stone-600">
                  {copy.tagline}
                </p>

                <div className="mt-5 flex items-baseline gap-1.5">
                  <span className="text-4xl font-bold tracking-tight text-stone-950">
                    {plan.priceDisplay}
                  </span>
                  <span className="text-xs font-medium text-stone-500">
                    {copy.cycle}
                  </span>
                </div>

                <div className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-stone-100 px-2.5 py-1 font-mono text-xs font-semibold text-stone-800">
                  <Coins className="h-3.5 w-3.5 text-amber-700" />
                  {plan.credits.toLocaleString()} {copy.creditsSuffix}
                </div>

                <ul className="mt-6 space-y-2.5 text-xs text-stone-700">
                  {copy.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal-700" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {isProSub &&
              profile?.tier === "pro" &&
              profile?.stripe_customer_id ? (
                <div className="mt-7 space-y-2">
                  <Button
                    id="manage-pro-subscription"
                    type="button"
                    size="lg"
                    variant="outline"
                    onClick={() => void handleOpenBillingPortal()}
                    disabled={openingPortal}
                    className="w-full border-amber-300 bg-amber-50/70 text-amber-950 hover:bg-amber-100"
                  >
                    {openingPortal ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        {t.pricing.ctaRedirecting}
                      </>
                    ) : isZh ? (
                      "管理 / 退订包月"
                    ) : (
                      "Manage / Cancel Plan"
                    )}
                  </Button>
                  <p className="text-center text-[11px] leading-snug text-stone-500">
                    {isZh
                      ? "可在账单门户随时取消自动续费，当期权益不受影响"
                      : "Cancel auto-renewal anytime in the billing portal."}
                  </p>
                </div>
              ) : (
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
                      {t.pricing.ctaRedirecting}
                    </>
                  ) : !user ? (
                    t.pricing.ctaSignInPurchase
                  ) : (
                    copy.ctaBuy
                  )}
                </Button>
              )}
            </div>
          );
        })}
      </div>

      {/* Billing Formula Transparency Card */}
      <div className="mt-10 rounded-2xl border border-stone-200 bg-stone-100/70 p-6">
        <h3 className="text-sm font-semibold text-stone-950">
          {t.pricing.billingTitle}
        </h3>
        <div className="mt-3 grid grid-cols-1 gap-4 text-xs text-stone-600 sm:grid-cols-3">
          <div className="rounded-xl border border-stone-200 bg-white p-3.5">
            <p className="font-mono font-semibold text-stone-900">
              {t.pricing.billingCards.cjkTitle}
            </p>
            <p className="mt-1">{t.pricing.billingCards.cjkDesc}</p>
          </div>
          <div className="rounded-xl border border-stone-200 bg-white p-3.5">
            <p className="font-mono font-semibold text-stone-900">
              {t.pricing.billingCards.latinTitle}
            </p>
            <p className="mt-1">{t.pricing.billingCards.latinDesc}</p>
          </div>
          <div className="rounded-xl border border-stone-200 bg-white p-3.5">
            <p className="font-mono font-semibold text-stone-900">
              {t.pricing.billingCards.formulaTitle}
            </p>
            <p className="mt-1">{t.pricing.billingCards.formulaDesc}</p>
          </div>
        </div>
      </div>

      {/* Free vs Pro Comparison Table */}
      <div className="mt-12">
        <h2 className="text-xl font-bold tracking-tight text-stone-950">
          {t.pricing.compareTitle}
        </h2>

        <div className="studio-surface mt-4 overflow-hidden rounded-2xl">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-stone-200 bg-stone-50">
                  <th className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wider text-stone-500">
                    {t.pricing.compareHeaders.capability}
                  </th>
                  <th className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wider text-teal-800">
                    {t.pricing.compareHeaders.free}
                  </th>
                  <th className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wider text-amber-800">
                    {t.pricing.compareHeaders.pro}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-200/80 text-xs sm:text-sm">
                {t.pricing.compareRows.map((row) => (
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

      {/* Official Support & Feedback Contact */}
      <div className="mt-10 rounded-2xl border border-stone-200/90 bg-white px-5 py-4 text-center text-xs text-stone-600">
        {isZh ? (
          <>
            对账单、退订、发票或产品功能有任何问题与建议？欢迎联系官方支持邮箱：{" "}
            <a
              href="mailto:support@voxoratts.com?subject=VoxoraTTS%20%E8%B4%A6%E5%8D%95%E4%B8%8E%E5%8F%8D%E9%A6%88"
              className="font-mono font-semibold text-teal-800 underline underline-offset-2 hover:text-teal-950"
            >
              support@voxoratts.com
            </a>
          </>
        ) : (
          <>
            Questions about billing, invoices, or feature feedback? Contact our
            official support email:{" "}
            <a
              href="mailto:support@voxoratts.com?subject=VoxoraTTS%20Support%20%26%20Feedback"
              className="font-mono font-semibold text-teal-800 underline underline-offset-2 hover:text-teal-950"
            >
              support@voxoratts.com
            </a>
          </>
        )}
      </div>
    </div>
  );
}
