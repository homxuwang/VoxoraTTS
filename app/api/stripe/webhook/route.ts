import { NextResponse, type NextRequest } from "next/server";
import type Stripe from "stripe";
import { getStripe, PRICING_PLANS } from "@/lib/stripe";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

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
    event = stripe.webhooks.constructEvent(rawBody, signature, webhookSecret);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Invalid signature";
    console.error("[stripe/webhook] Signature verification failed:", message);
    return NextResponse.json({ error: message }, { status: 400 });
  }

  const admin = getSupabaseAdminClient();
  if (!admin) {
    console.error("[stripe/webhook] Supabase admin client unavailable.");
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

        const { error: grantError } = await admin.rpc(
          "grant_purchased_credits",
          {
            p_user_id: userId,
            p_amount: Math.floor(credits),
            p_reference_id: `stripe_session_${session.id}`,
            p_upgrade_to_pro: upgradeToPro,
            p_stripe_customer_id: stripeCustomerId,
            p_stripe_subscription_id: stripeSubscriptionId,
          }
        );

        if (grantError) {
          console.error(
            "[stripe/webhook] Failed to grant checkout credits:",
            grantError
          );
          return NextResponse.json(
            { error: "Failed to record purchased credits." },
            { status: 500 }
          );
        }
        break;
      }

      case "invoice.paid": {
        const invoice = event.data.object as Stripe.Invoice;

        // Only grant recurring credits on renewal cycles (initial checkout is handled above)
        if (invoice.billing_reason !== "subscription_cycle") {
          break;
        }

        const stripeCustomerId =
          typeof invoice.customer === "string"
            ? invoice.customer
            : invoice.customer?.id ?? null;

        if (!stripeCustomerId) break;

        const { data: profile } = await admin
          .from("profiles")
          .select("id, stripe_subscription_id")
          .eq("stripe_customer_id", stripeCustomerId)
          .single();

        if (!profile?.id) {
          console.warn(
            "[stripe/webhook] No profile found for renewal customer:",
            stripeCustomerId
          );
          break;
        }

        const monthlyCredits = PRICING_PLANS.pro_monthly.credits;
        const { error: renewalError } = await admin.rpc(
          "grant_purchased_credits",
          {
            p_user_id: profile.id as string,
            p_amount: monthlyCredits,
            p_reference_id: `stripe_invoice_${invoice.id}`,
            p_upgrade_to_pro: true,
            p_stripe_customer_id: stripeCustomerId,
            p_stripe_subscription_id:
              (profile.stripe_subscription_id as string | null) ?? null,
          }
        );

        if (renewalError) {
          console.error(
            "[stripe/webhook] Failed to grant subscription renewal credits:",
            renewalError
          );
          return NextResponse.json(
            { error: "Failed to record renewal credits." },
            { status: 500 }
          );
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
          const { error: downgradeError } = await admin
            .from("profiles")
            .update({
              tier: "free",
              stripe_subscription_id: null,
            })
            .eq("stripe_customer_id", stripeCustomerId);

          if (downgradeError) {
            console.error(
              "[stripe/webhook] Failed to downgrade canceled subscription:",
              downgradeError
            );
          }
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
