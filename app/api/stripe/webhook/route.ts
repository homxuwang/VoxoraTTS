import { NextResponse, type NextRequest } from "next/server";
import type Stripe from "stripe";
import { notifyApiError } from "@/lib/alerts";
import {
  downgradeSubscriptionByCustomerId,
  getUserByStripeCustomerId,
  grantPurchasedCredits,
  hasUserPurchasedPlan,
  isD1Configured,
} from "@/lib/db/d1";
import { getStripe, PRICING_PLANS, type PlanId } from "@/lib/stripe";

async function fulfillCheckoutSession(
  session: Stripe.Checkout.Session
): Promise<void> {
  if (session.payment_status !== "paid" && session.mode === "payment") {
    return;
  }

  const userId =
    session.metadata?.userId || session.client_reference_id || null;
  const credits = Number(session.metadata?.credits ?? "0");
  const upgradeToPro = session.metadata?.upgradeToPro === "true";

  if (!userId || !Number.isFinite(credits) || credits <= 0) {
    console.warn(
      "[stripe/webhook] Missing metadata on checkout session:",
      session.id
    );
    return;
  }

  const planId = session.metadata?.planId ?? null;
  const matchedPlan =
    planId && planId in PRICING_PLANS ? PRICING_PLANS[planId as PlanId] : null;
  if (matchedPlan?.oneTimePerUser) {
    const alreadyPurchased = await hasUserPurchasedPlan(userId, matchedPlan.id);
    if (alreadyPurchased) {
      console.warn(
        `[stripe/webhook] Skipping duplicate one-time plan (${matchedPlan.id}) fulfillment for user ${userId}, session ${session.id}`
      );
      return;
    }
  }

  const stripeCustomerId =
    typeof session.customer === "string"
      ? session.customer
      : session.customer?.id ?? null;
  const stripeSubscriptionId =
    typeof session.subscription === "string"
      ? session.subscription
      : session.subscription?.id ?? null;

  await grantPurchasedCredits({
    userId,
    amount: Math.floor(credits),
    referenceId: `stripe_session_${session.id}`,
    upgradeToPro,
    stripeCustomerId,
    stripeSubscriptionId,
    planId,
    amountCents:
      typeof session.amount_total === "number" ? session.amount_total : null,
    currency: session.currency ?? null,
    billingMode: session.mode === "subscription" ? "subscription" : "payment",
  });
}

export async function POST(request: NextRequest) {
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
  if (!webhookSecret) {
    console.error("[stripe/webhook] STRIPE_WEBHOOK_SECRET is missing.");
    return NextResponse.json(
      { error: "Webhook secret is not configured." },
      { status: 500 }
    );
  }

  const signature = request.headers.get("stripe-signature");
  if (!signature) {
    return NextResponse.json(
      { error: "Missing stripe-signature header." },
      { status: 400 }
    );
  }

  const rawBody = await request.text();
  const stripe = getStripe();

  let event: Stripe.Event;
  try {
    event = await stripe.webhooks.constructEventAsync(
      rawBody,
      signature,
      webhookSecret
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Invalid signature";
    console.error("[stripe/webhook] Signature verification failed:", message);
    return NextResponse.json({ error: message }, { status: 400 });
  }

  if (!(await isD1Configured())) {
    console.error("[stripe/webhook] Database is not configured.");
    return NextResponse.json(
      { error: "Database service unavailable." },
      { status: 500 }
    );
  }

  try {
    switch (event.type) {
      case "checkout.session.completed":
      case "checkout.session.async_payment_succeeded": {
        const session = event.data.object as Stripe.Checkout.Session;
        await fulfillCheckoutSession(session);
        break;
      }

      case "invoice.paid": {
        const invoice = event.data.object as Stripe.Invoice;

        if (invoice.billing_reason !== "subscription_cycle") {
          break;
        }

        const stripeCustomerId =
          typeof invoice.customer === "string"
            ? invoice.customer
            : invoice.customer?.id ?? null;

        if (!stripeCustomerId) break;

        const profile = await getUserByStripeCustomerId(stripeCustomerId);
        if (!profile) {
          console.warn(
            "[stripe/webhook] No user found for renewal customer:",
            stripeCustomerId
          );
          break;
        }

        await grantPurchasedCredits({
          userId: profile.id,
          amount: PRICING_PLANS.pro_monthly.credits,
          referenceId: `stripe_invoice_${invoice.id}`,
          upgradeToPro: true,
          stripeCustomerId,
          stripeSubscriptionId: profile.stripe_subscription_id,
          planId: PRICING_PLANS.pro_monthly.id,
          amountCents:
            typeof invoice.amount_paid === "number" ? invoice.amount_paid : null,
          currency: invoice.currency ?? null,
          billingMode: "renewal",
        });
        break;
      }

      case "invoice.payment_failed": {
        const invoice = event.data.object as Stripe.Invoice;
        const stripeCustomerId =
          typeof invoice.customer === "string"
            ? invoice.customer
            : invoice.customer?.id ?? "unknown";
        console.warn(
          "[stripe/webhook] Subscription invoice payment failed:",
          invoice.id,
          stripeCustomerId
        );
        notifyApiError({
          source: "/api/stripe/webhook",
          provider: "stripe",
          severity: "warning",
          error: `Stripe subscription payment failed (invoice ${invoice.id})`,
          metadata: {
            eventType: event.type,
            customerId: stripeCustomerId,
          },
        });
        break;
      }

      case "customer.subscription.updated": {
        const subscription = event.data.object as Stripe.Subscription;
        const stripeCustomerId =
          typeof subscription.customer === "string"
            ? subscription.customer
            : subscription.customer?.id ?? null;

        if (
          stripeCustomerId &&
          (subscription.status === "canceled" ||
            subscription.status === "unpaid" ||
            subscription.status === "incomplete_expired")
        ) {
          await downgradeSubscriptionByCustomerId(stripeCustomerId);
        }
        break;
      }

      case "customer.subscription.deleted": {
        const subscription = event.data.object as Stripe.Subscription;
        const stripeCustomerId =
          typeof subscription.customer === "string"
            ? subscription.customer
            : subscription.customer?.id ?? null;

        if (stripeCustomerId) {
          await downgradeSubscriptionByCustomerId(stripeCustomerId);
        }
        break;
      }

      default:
        break;
    }

    return NextResponse.json({ received: true });
  } catch (error) {
    console.error("[stripe/webhook] Handler error:", error);
    notifyApiError({
      source: "/api/stripe/webhook",
      provider: "stripe",
      severity: "critical",
      statusCode: 500,
      error,
      metadata: {
        eventType: event.type,
        eventId: event.id,
      },
    });
    return NextResponse.json(
      { error: "Webhook processing failed." },
      { status: 500 }
    );
  }
}
