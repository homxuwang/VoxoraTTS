export type PlanId = "credits_500" | "credits_2000" | "pro_monthly";

export interface PricingPlan {
  id: PlanId;
  name: string;
  tagline: string;
  priceDisplay: string;
  billingCycle: "one-time" | "monthly";
  mode: "payment" | "subscription";
  credits: number;
  upgradeToPro: boolean;
  badge?: string;
  priceEnvVar: string;
  features: string[];
}

export const FREE_STARTER_CREDITS = 100;

export const PRICING_PLANS: Record<PlanId, PricingPlan> = {
  credits_500: {
    id: "credits_500",
    name: "Starter Pack",
    tagline: "Pay-as-you-go Pro credits with no recurring commitment.",
    priceDisplay: "$9",
    billingCycle: "one-time",
    mode: "payment",
    credits: 500,
    upgradeToPro: false,
    priceEnvVar: "STRIPE_PRICE_CREDITS_500",
    features: [
      "500 BreezeBlue Expressive credits",
      "~5,000 Latin chars or ~2,500 CJK chars",
      "Audio Tags & Voice Design prompting",
      "30-day cloud audio history retention",
      "Credits never expire",
    ],
  },
  credits_2000: {
    id: "credits_2000",
    name: "Creator Pack",
    tagline: "Best value credit top-up for podcasts, videos, and narration.",
    priceDisplay: "$29",
    billingCycle: "one-time",
    mode: "payment",
    credits: 2000,
    upgradeToPro: false,
    badge: "Best Value",
    priceEnvVar: "STRIPE_PRICE_CREDITS_2000",
    features: [
      "2,000 BreezeBlue Expressive credits",
      "~20,000 Latin chars or ~10,000 CJK chars",
      "Up to 5,000 characters per synthesis",
      "Instant zero-credit repeat cache hits",
      "Credits never expire",
    ],
  },
  pro_monthly: {
    id: "pro_monthly",
    name: "Pro Studio",
    tagline: "Ad-free studio workspace with monthly BreezeBlue credits.",
    priceDisplay: "$19",
    billingCycle: "monthly",
    mode: "subscription",
    credits: 1500,
    upgradeToPro: true,
    badge: "Most Popular",
    priceEnvVar: "STRIPE_PRICE_PRO_MONTHLY",
    features: [
      "1,500 Pro credits refilled every month",
      "100% Ad-free workspace experience",
      "Full BreezeBlue Voice Design & Audio Tags",
      "Up to 5,000 characters per request",
      "30-day cloud audio storage & full history",
    ],
  },
};
