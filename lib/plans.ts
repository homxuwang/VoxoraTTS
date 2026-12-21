export type PlanId = "trial_pack" | "credits_500" | "credits_2000" | "pro_monthly";

export interface PricingPlan {
  id: PlanId;
  name: string;
  tagline: string;
  priceDisplay: string;
  /** Exact amount charged via Stripe Checkout (USD cents). */
  unitAmountCents: number;
  currency: "usd";
  billingCycle: "one-time" | "monthly";
  mode: "payment" | "subscription";
  credits: number;
  upgradeToPro: boolean;
  /** When true, each user account can purchase this plan at most once. */
  oneTimePerUser?: boolean;
  badge?: string;
  priceEnvVar: string;
  features: string[];
}

export const FREE_STARTER_CREDITS = 100;

export const PRICING_PLANS: Record<PlanId, PricingPlan> = {
  trial_pack: {
    id: "trial_pack",
    name: "First-Time Trial",
    tagline: "Lowest-cost pack to test all paid voice models. Limit 1 per account.",
    priceDisplay: "$1.9",
    unitAmountCents: 190,
    currency: "usd",
    billingCycle: "one-time",
    mode: "payment",
    credits: 3000,
    upgradeToPro: false,
    oneTimePerUser: true,
    badge: "Limit 1 / Account",
    priceEnvVar: "STRIPE_PRICE_TRIAL_PACK",
    features: [
      "3,000 paid voice credits (MiMo-V2.5 / BreezeBlue v2)",
      "~30,000 Latin chars (~30 min) or ~15,000 CJK chars (~60 min)",
      "Full Audio Tags & Voice Design prompting",
      "30-day cloud audio history retention",
      "One-time purchase · Limit 1 per account · Credits never expire",
    ],
  },
  credits_500: {
    id: "credits_500",
    name: "Starter Pack",
    tagline: "Pay-as-you-go Pro credits with no recurring commitment.",
    priceDisplay: "$4.9",
    unitAmountCents: 490,
    currency: "usd",
    billingCycle: "one-time",
    mode: "payment",
    credits: 10000,
    upgradeToPro: false,
    priceEnvVar: "STRIPE_PRICE_CREDITS_500",
    features: [
      "10,000 BreezeBlue Expressive credits",
      "~100,000 Latin chars (~100 min) or ~50,000 CJK chars (~200 min)",
      "Audio Tags & Voice Design prompting",
      "30-day cloud audio history retention",
      "Credits never expire",
    ],
  },
  credits_2000: {
    id: "credits_2000",
    name: "Creator Pack",
    tagline: "Best value credit top-up for podcasts, videos, and narration.",
    priceDisplay: "$19",
    unitAmountCents: 1900,
    currency: "usd",
    billingCycle: "one-time",
    mode: "payment",
    credits: 40000,
    upgradeToPro: false,
    badge: "Best Value",
    priceEnvVar: "STRIPE_PRICE_CREDITS_2000",
    features: [
      "40,000 BreezeBlue Expressive credits",
      "~400,000 Latin chars (~400 min) or ~200,000 CJK chars (~800 min)",
      "Up to 5,000 characters per synthesis",
      "Instant zero-credit repeat cache hits",
      "Credits never expire",
    ],
  },
  pro_monthly: {
    id: "pro_monthly",
    name: "Pro Studio",
    tagline: "Ad-free studio workspace with monthly BreezeBlue credits.",
    priceDisplay: "$12",
    unitAmountCents: 1200,
    currency: "usd",
    billingCycle: "monthly",
    mode: "subscription",
    credits: 30000,
    upgradeToPro: true,
    badge: "Most Popular",
    priceEnvVar: "STRIPE_PRICE_PRO_MONTHLY",
    features: [
      "30,000 Pro credits refilled every month",
      "~300,000 Latin chars (~300 min) or ~150,000 CJK chars (~600 min)",
      "100% Ad-free workspace experience",
      "Full BreezeBlue Voice Design & Audio Tags",
      "Up to 5,000 characters per request",
      "30-day cloud audio storage & full history",
    ],
  },
};
