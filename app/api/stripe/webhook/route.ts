import { NextResponse, type NextRequest } from "next/server";
import type Stripe from "stripe";
import {
  downgradeSubscriptionByCustomerId,
  getUserByStripeCustomerId,
  grantPurchasedCredits,
  isD1Configured,
} from "@/lib/db/d1";
import { getStripe, PRICING_PLANS } from "@/lib/stripe";

export async function POST(request: NextRequest) {
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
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
    console.error("[stripe/webhook] Cloudflare D1 is not configured.");
    return NextResponse.json(
      { error: "Database service unavailable." },
      { status: 500 }
    );
  }

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session;
        if (session.payment_status !== "paid" && session.mode === "payment") {
          break;
        }

        const userId =
          session.metadata?.userId || session.client_reference_id || null;
        const credits = Number(session.metadata?.credits ?? "0");
        const upgradeToPro = session.metadata?.upgradeToPro === "true";

        if (!userId || !Number.isFinite(credits) || credits <= 0) {
          console.warn(
            "[stripe/webhook] Missing metadata on checkout.session.completed:",
            session.id
          );
          break;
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
        });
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
            "[stripe/webhook] No D1 user found for renewal customer:",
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
        });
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
    return NextResponse.json(
      { error: "Webhook processing failed." },
      { status: 500 }
    );
  }
}
