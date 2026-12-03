import { NextResponse, type NextRequest } from "next/server";
import { notifyApiError } from "@/lib/alerts";
import { getSessionProfile } from "@/lib/auth/session";
import { getStripe } from "@/lib/stripe";

/**
 * POST /api/stripe/portal
 *
 * Creates a Stripe Customer Billing Portal session so signed-in paid users
 * can manage payment methods, download invoices, and cancel or resume subscriptions.
 */
export async function POST(request: NextRequest) {
  try {
    const profile = await getSessionProfile();
    if (!profile) {
      return NextResponse.json(
        { error: "Please sign in to manage your billing and subscriptions." },
        { status: 401 }
      );
    }

    if (!profile.stripe_customer_id) {
      return NextResponse.json(
        {
          error:
            "No billing account found yet. Purchase a credit pack or subscription first.",
        },
        { status: 400 }
      );
    }

    const appUrl =
      process.env.NEXT_PUBLIC_APP_URL?.replace(/\/+$/, "") ||
      request.nextUrl.origin;

    const stripe = getStripe();
    const portalSession = await stripe.billingPortal.sessions.create({
      customer: profile.stripe_customer_id,
      return_url: `${appUrl}/pricing`,
    });

    return NextResponse.json({ url: portalSession.url });
  } catch (error) {
    console.error("[stripe/portal] Failed to create portal session:", error);
    notifyApiError({
      source: "/api/stripe/portal",
      provider: "stripe",
      severity: "error",
      statusCode: 500,
      error,
    });
    const message =
      error instanceof Error
        ? error.message
        : "Failed to open billing management portal.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
