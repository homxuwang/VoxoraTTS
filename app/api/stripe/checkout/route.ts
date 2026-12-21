import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { notifyApiError } from "@/lib/alerts";
import { getSessionProfile } from "@/lib/auth/session";
import { hasUserPurchasedPlan, isD1Configured } from "@/lib/db/d1";
import { getStripe, getStripePriceId, PRICING_PLANS, type PlanId } from "@/lib/stripe";

const checkoutSchema = z.object({
  planId: z.enum(["trial_pack", "credits_500", "credits_2000", "pro_monthly"]),
});

export async function POST(request: NextRequest) {
  try {
    const profile = await getSessionProfile();

    if (!profile) {
      return NextResponse.json(
        {
          error:
            "Please sign in before purchasing credits or subscribing to a paid plan.",
        },
        { status: 401 }
      );
    }

    const body: unknown = await request.json().catch(() => null);
    const parsed = checkoutSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid plan selection." },
        { status: 400 }
      );
    }

    const planId: PlanId = parsed.data.planId;
    const plan = PRICING_PLANS[planId];

    if (plan.oneTimePerUser && (await isD1Configured())) {
      const alreadyPurchased = await hasUserPurchasedPlan(profile.id, plan.id);
      if (alreadyPurchased) {
        return NextResponse.json(
          {
            error:
              "Each account can purchase the First-Time Trial pack only once. Please choose Starter Pack or Pro Studio instead.",
            code: "ONE_TIME_PLAN_ALREADY_PURCHASED",
          },
          { status: 409 }
        );
      }
    }

    const stripe = getStripe();

    const useFixedPriceId = process.env.STRIPE_USE_FIXED_PRICE_ID === "true";
    const lineItems = useFixedPriceId
      ? [{ price: getStripePriceId(planId), quantity: 1 }]
      : [
          {
            price_data: {
              currency: plan.currency,
              unit_amount: plan.unitAmountCents,
              product_data: {
                name: `VoxoraTTS ${plan.name}`,
                description: `${plan.credits.toLocaleString()} credits · ${plan.tagline}`,
              },
              ...(plan.mode === "subscription"
                ? { recurring: { interval: "month" as const } }
                : {}),
            },
            quantity: 1,
          },
        ];

    const appUrl =
      process.env.NEXT_PUBLIC_APP_URL?.replace(/\/+$/, "") ||
      request.nextUrl.origin;

    const stripeCustomerId = profile.stripe_customer_id ?? undefined;

    const metadata = {
      userId: profile.id,
      planId: plan.id,
      credits: String(plan.credits),
      upgradeToPro: plan.upgradeToPro ? "true" : "false",
    };

    const session = await stripe.checkout.sessions.create({
      mode: plan.mode,
      client_reference_id: profile.id,
      customer: stripeCustomerId,
      customer_email: stripeCustomerId ? undefined : profile.email ?? undefined,
      // Always create a Stripe Customer on one-time credit packs so buyers receive
      // 30-day cloud retention and Billing Portal access to receipts & invoices.
      customer_creation:
        !stripeCustomerId && plan.mode === "payment" ? "always" : undefined,
      line_items: lineItems,
      metadata,
      subscription_data:
        plan.mode === "subscription"
          ? {
              metadata,
            }
          : undefined,
      allow_promotion_codes: true,
      success_url: `${appUrl}/pricing?checkout=success&plan=${plan.id}`,
      cancel_url: `${appUrl}/pricing?checkout=canceled`,
    });

    if (!session.url) {
      return NextResponse.json(
        { error: "Stripe did not return a checkout URL." },
        { status: 500 }
      );
    }

    return NextResponse.json({ url: session.url, sessionId: session.id });
  } catch (error) {
    console.error("[stripe/checkout] Failed to create session:", error);
    notifyApiError({
      source: "/api/stripe/checkout",
      provider: "stripe",
      severity: "error",
      statusCode: 500,
      error,
    });
    const message =
      error instanceof Error ? error.message : "Failed to initialize checkout.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
