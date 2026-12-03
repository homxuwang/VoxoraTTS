import Stripe from "stripe";
import { PRICING_PLANS, type PlanId } from "./plans";

export { PRICING_PLANS, type PlanId, type PricingPlan } from "./plans";

let cachedStripe: Stripe | null = null;

export function getStripe(): Stripe {
  if (cachedStripe) {
    return cachedStripe;
  }

  const secretKey = process.env.STRIPE_SECRET_KEY?.trim();
  if (!secretKey) {
    throw new Error("STRIPE_SECRET_KEY is not configured.");
  }

  cachedStripe = new Stripe(secretKey, {
    typescript: true,
    httpClient: Stripe.createFetchHttpClient(),
  });

  return cachedStripe;
}

export function getStripePriceId(planId: PlanId): string {
  const plan = PRICING_PLANS[planId];
  const priceId = process.env[plan.priceEnvVar]?.trim();
  if (!priceId) {
    throw new Error(
      `Stripe price ID environment variable ${plan.priceEnvVar} is not configured.`
    );
  }
  return priceId;
}
