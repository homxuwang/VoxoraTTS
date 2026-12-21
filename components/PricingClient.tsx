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
import { useCheckoutTracker } from "@/lib/checkout-tracker";
import { DUBBING_PILOT } from "@/lib/dubbing/config";
import { PRICING_PLANS, type PlanId } from "@/lib/plans";
import { useAuth } from "./AuthProvider";
import { trackEvent } from "./GoogleAnalytics";
import { useLanguage } from "./LanguageProvider";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { cn } from "@/lib/utils";

export function PricingClient() {
  const searchParams = useSearchParams();
  const checkoutStatus = searchParams.get("checkout");
  const { user, profile, hasPurchasedTrialPack, openAuthModal, refreshProfile } = useAuth();
  const { locale, t } = useLanguage();
  const isZh = locale === "zh";

  const [loadingPlan, setLoadingPlan] = useState<PlanId | null>(null);
  const [openingPortal, setOpeningPortal] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const { track, onHoverStart, onHoverEnd } = useCheckoutTracker(
    isZh ? "/pricing" : "/en/pricing",
    Boolean(user)
  );

  useEffect(() => {
    if (checkoutStatus === "success") {
      track("checkout_success", searchParams.get("plan") ?? "stripe");
      void refreshProfile();
    } else if (checkoutStatus === "canceled") {
      track("checkout_canceled", "stripe");
    }
  }, [checkoutStatus, refreshProfile, searchParams, track]);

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
    trackEvent("begin_checkout", {
      plan_id: planId,
      authenticated: Boolean(user),
    });
    track("cta_click", planId);

    if (!user) {
      track("auth_gate", planId);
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

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        track("checkout_error", planId, { status: response.status });
        setErrorMessage(data.error || "Unable to start Stripe Checkout.");
        return;
      }

      if (data.url) {
        track("checkout_redirect", planId);
        window.location.href = data.url;
      }
    } catch {
      track("checkout_error", planId, { reason: "network" });
      setErrorMessage("Network error while creating Stripe Checkout session.");
    } finally {
      setLoadingPlan(null);
    }
  };

  const paidPlans: PlanId[] = ["credits_500", "pro_monthly", "credits_2000"];

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-12 lg:px-8">
      {/* Checkout Feedback Banners */}
      {checkoutStatus === "success" && (
        <div className="voxora-fade-up mb-8 flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/90 px-4 py-3.5 text-sm text-emerald-900">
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
        <div className="voxora-fade-up mb-8 flex items-center gap-3 rounded-2xl border border-[#dfe3de] bg-[#eff2ef] px-4 py-3 text-sm text-[#495552]">
          <XCircle className="h-5 w-5 shrink-0 text-[#727e7b]" />
          <span>{t.pricing.checkoutCanceled}</span>
        </div>
      )}

      {/* Header */}
      <div className="mx-auto max-w-2xl text-center">
        <h1 className="text-3xl font-bold tracking-[-0.03em] text-[#0e1413] sm:text-4xl">
          {t.pricing.title}
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-[#55615e] sm:text-base">
          {t.pricing.subtitlePrefix}
          <strong className="font-semibold text-[#0e1413]">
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

      {/* First-Time Paid Trial Pack ($1.9 · 3,000 Credits · Limit 1 per Account) */}
      {(() => {
        const trialPlan = PRICING_PLANS.trial_pack;
        const trialCopy = t.pricing.plans.trial_pack;
        const trialBusy = loadingPlan === "trial_pack";
        return (
          <div
            data-track-section="plan_trial_pack"
            onMouseEnter={() => onHoverStart("trial_pack")}
            onMouseLeave={() => onHoverEnd("trial_pack")}
            className="studio-surface mt-8 flex flex-col justify-between gap-5 rounded-2xl border-teal-700/30 bg-gradient-to-r from-teal-50/70 via-white to-amber-50/45 p-5 sm:p-6 lg:flex-row lg:items-center"
          >
            <div className="space-y-2.5 lg:max-w-2xl">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-bold tracking-[-0.015em] text-[#0e1413]">
                  {trialCopy.name}
                </h2>
                <Badge variant="free" className="border-teal-700/30 bg-teal-100/80 text-teal-900">
                  <Sparkles className="h-3 w-3" />
                  {trialCopy.badge}
                </Badge>
                <span className="inline-flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-0.5 font-mono text-xs font-semibold text-teal-900 ring-1 ring-teal-700/15">
                  <Coins className="h-3 w-3 text-teal-700" />
                  {trialPlan.credits.toLocaleString()} {trialCopy.creditsSuffix}
                </span>
              </div>

              <p className="text-xs leading-relaxed text-[#495552]">
                {trialCopy.tagline}
              </p>

              <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-[#3b4744]">
                {trialCopy.features.slice(0, 3).map((feat) => (
                  <span key={feat} className="inline-flex items-center gap-1.5">
                    <Check className="h-3.5 w-3.5 shrink-0 text-teal-700" />
                    <span>{feat}</span>
                  </span>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 lg:flex-col lg:items-end lg:gap-2.5">
              <div className="flex items-baseline gap-1.5">
                <span className="text-3xl font-bold tracking-[-0.03em] tabular-nums text-[#0e1413] sm:text-4xl">
                  {trialPlan.priceDisplay}
                </span>
                <span className="text-xs font-medium text-[#6a7673]">
                  / {trialCopy.cycle}
                </span>
              </div>

              <Button
                id="checkout-trial_pack"
                type="button"
                size="lg"
                variant={hasPurchasedTrialPack ? "secondary" : "accent"}
                onClick={() => void handleCheckout("trial_pack")}
                disabled={loadingPlan !== null || hasPurchasedTrialPack}
                className="min-w-[190px]"
              >
                {trialBusy ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    {t.pricing.ctaRedirecting}
                  </>
                ) : hasPurchasedTrialPack ? (
                  isZh ? (
                    "已购买（每人限购 1 次）"
                  ) : (
                    "Already Purchased (Limit 1)"
                  )
                ) : !user ? (
                  t.pricing.ctaSignInPurchase
                ) : (
                  trialCopy.ctaBuy
                )}
              </Button>
            </div>
          </div>
        );
      })()}

      {/* 4-Column Pricing Grid: Free Lead-Gen Plan + 3 Paid Stripe Plans */}
      <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-4">
        {/* FREE LEAD-GEN PLAN ($0 + 100 Limited Paid Credits) */}
        <div className="studio-card-interactive flex flex-col justify-between rounded-2xl p-6">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold tracking-[-0.015em] text-[#0e1413]">
                {t.pricing.freePlan.name}
              </h2>
              <Badge variant="free">
                <Gift className="h-3 w-3" />
                {t.pricing.freePlan.badge}
              </Badge>
            </div>

            <p className="mt-2 text-xs leading-relaxed text-[#586461]">
              {t.pricing.freePlan.tagline}
            </p>

            <div className="mt-5 flex items-baseline gap-1.5">
              <span className="text-4xl font-bold tracking-[-0.03em] tabular-nums text-[#0e1413]">
                {t.pricing.freePlan.priceDisplay}
              </span>
              <span className="text-xs font-medium text-[#707c79]">
                / {t.pricing.freePlan.cycle}
              </span>
            </div>

            <div className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-teal-200/80 bg-teal-50/80 px-2.5 py-1 font-mono text-xs font-semibold text-teal-900">
              <Coins className="h-3.5 w-3.5 text-teal-700" />
              {t.pricing.freePlan.creditsChip}
            </div>

            <ul className="mt-6 space-y-2.5 text-xs text-[#3b4744]">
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
              data-track-section={`plan_${plan.id}`}
              onMouseEnter={() => onHoverStart(plan.id)}
              onMouseLeave={() => onHoverEnd(plan.id)}
              className={cn(
                "flex flex-col justify-between rounded-2xl p-6 transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]",
                isProSub
                  ? "studio-console-pro text-white hover:-translate-y-0.5"
                  : "studio-card-interactive"
              )}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h2
                    className={cn(
                      "text-base font-bold tracking-[-0.015em]",
                      isProSub ? "text-white" : "text-[#0e1413]"
                    )}
                  >
                    {copy.name}
                  </h2>
                  {copy.badge &&
                    (isProSub ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/30 bg-amber-400/15 px-2.5 py-0.5 text-[11px] font-medium text-amber-200">
                        <Sparkles className="h-3 w-3" />
                        {copy.badge}
                      </span>
                    ) : (
                      <Badge variant="secondary">{copy.badge}</Badge>
                    ))}
                </div>

                <p
                  className={cn(
                    "mt-2 text-xs leading-relaxed",
                    isProSub ? "text-white/65" : "text-[#586461]"
                  )}
                >
                  {copy.tagline}
                </p>

                <div className="mt-5 flex items-baseline gap-1.5">
                  <span
                    className={cn(
                      "text-4xl font-bold tracking-[-0.03em] tabular-nums",
                      isProSub ? "text-white" : "text-[#0e1413]"
                    )}
                  >
                    {plan.priceDisplay}
                  </span>
                  <span
                    className={cn(
                      "text-xs font-medium",
                      isProSub ? "text-white/55" : "text-[#707c79]"
                    )}
                  >
                    {copy.cycle}
                  </span>
                </div>

                <div
                  className={cn(
                    "mt-3 inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 font-mono text-xs font-semibold tabular-nums",
                    isProSub
                      ? "border border-white/12 bg-white/[0.07] text-amber-200"
                      : "bg-[#eff2ef] text-[#1c2624]"
                  )}
                >
                  <Coins
                    className={cn(
                      "h-3.5 w-3.5",
                      isProSub ? "text-amber-400" : "text-amber-700"
                    )}
                  />
                  {plan.credits.toLocaleString()} {copy.creditsSuffix}
                </div>

                <ul
                  className={cn(
                    "mt-6 space-y-2.5 text-xs",
                    isProSub ? "text-white/80" : "text-[#3b4744]"
                  )}
                >
                  {copy.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2">
                      <Check
                        className={cn(
                          "mt-0.5 h-3.5 w-3.5 shrink-0",
                          isProSub ? "text-amber-400" : "text-teal-700"
                        )}
                      />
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
                    className="w-full border-amber-400/35 bg-amber-400/15 text-amber-100 hover:bg-amber-400/25 hover:border-amber-300/50"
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
                  <p className="text-center text-[11px] leading-snug text-white/50">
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
                  className={cn(
                    "mt-7 w-full",
                    isProSub &&
                      "bg-amber-500 text-[#140e07] hover:bg-amber-400 shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_8px_24px_-8px_rgba(245,158,11,0.55)]"
                  )}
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

      {/* Cross-border Dubbing Pack Credit Redemption Strip */}
      <div
        data-track-section="dubbing_strip"
        className="studio-surface mt-6 flex flex-col items-start justify-between gap-4 rounded-2xl border-teal-700/20 bg-teal-50/40 p-5 sm:flex-row sm:items-center"
      >
        <div>
          <p className="text-sm font-semibold text-[#0e1413]">
            {isZh
              ? "做跨境短视频？站内积分可以直接换三语人工配音包"
              : "Selling cross-border? Redeem credits for an EN / JA / KO dubbing pack"}
          </p>
          <p className="mt-1 text-xs text-[#55615e]">
            {isZh
              ? `中文文案转英 / 日 / 韩 3 条 MP3，人工校对译文和发音。${DUBBING_PILOT.priceCredits.toLocaleString()} 积分/套（买 ${PRICING_PLANS.credits_500.priceDisplay} Starter 充值包刚好做 4 套），也可以单买 ¥${DUBBING_PILOT.priceCny}/套。`
              : `Chinese script to English, Japanese, and Korean MP3s with human translation & pronunciation review — ${DUBBING_PILOT.priceCredits.toLocaleString()} credits/pack (Starter Pack covers 4 packs).`}
          </p>
        </div>
        <Button asChild variant="accent" size="sm" className="shrink-0">
          <Link href="/dubbing" onClick={() => track("cta_click", "dubbing_strip")}>
            {isZh ? "听成品 & 下单" : "Hear Samples"}
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </Button>
      </div>

      {/* Billing Formula Transparency Card */}
      <div data-track-section="billing_formula" className="studio-surface mt-10 rounded-2xl p-6">
        <div className="flex items-center gap-2">
          <span className="h-1.5 w-1.5 rounded-full bg-teal-600" />
          <h3 className="text-sm font-semibold tracking-[-0.01em] text-[#0e1413]">
            {t.pricing.billingTitle}
          </h3>
        </div>
        <div className="mt-4 grid grid-cols-1 gap-3.5 text-xs text-[#596562] sm:grid-cols-3">
          <div className="rounded-xl border border-[#e7ebe7] bg-[#f7f9f7] p-4">
            <p className="font-mono font-semibold text-[#0e1413]">
              {t.pricing.billingCards.cjkTitle}
            </p>
            <p className="mt-1 leading-relaxed">{t.pricing.billingCards.cjkDesc}</p>
          </div>
          <div className="rounded-xl border border-[#e7ebe7] bg-[#f7f9f7] p-4">
            <p className="font-mono font-semibold text-[#0e1413]">
              {t.pricing.billingCards.latinTitle}
            </p>
            <p className="mt-1 leading-relaxed">{t.pricing.billingCards.latinDesc}</p>
          </div>
          <div className="rounded-xl border border-[#e7ebe7] bg-[#f7f9f7] p-4">
            <p className="font-mono font-semibold text-[#0e1413]">
              {t.pricing.billingCards.formulaTitle}
            </p>
            <p className="mt-1 leading-relaxed">{t.pricing.billingCards.formulaDesc}</p>
          </div>
        </div>
      </div>

      {/* Free vs Pro Comparison Table */}
      <div className="mt-12">
        <h2 className="text-xl font-bold tracking-[-0.025em] text-[#0e1413]">
          {t.pricing.compareTitle}
        </h2>

        <div className="studio-surface mt-4 overflow-hidden rounded-2xl">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#e6e9e5] bg-[#f7f9f7]">
                  <th className="px-5 py-3.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#6a7673]">
                    {t.pricing.compareHeaders.capability}
                  </th>
                  <th className="px-5 py-3.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-teal-800">
                    {t.pricing.compareHeaders.free}
                  </th>
                  <th className="px-5 py-3.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-amber-800">
                    {t.pricing.compareHeaders.pro}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eaede9] text-xs sm:text-sm">
                {t.pricing.compareRows.map((row) => (
                  <tr
                    key={row.feature}
                    className="bg-white transition-colors hover:bg-[#fafbfa]"
                  >
                    <td className="px-5 py-3.5 font-medium text-[#0e1413]">
                      {row.feature}
                    </td>
                    <td className="px-5 py-3.5 text-[#586461]">{row.free}</td>
                    <td className="px-5 py-3.5 font-medium text-[#0e1413]">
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
      <div className="studio-surface mt-10 rounded-2xl px-5 py-4 text-center text-xs text-[#596562]">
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
