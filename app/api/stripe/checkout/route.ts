import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getStripe, getStripePriceId, PRICING_PLANS, type PlanId } from "@/lib/stripe";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

const checkoutSchema = z.object({
  planId: z.enum(["credits_500", "credits_2000", "pro_monthly"]),
});

export async function POST(request: NextRequest) {
  try {
    const supabase = await createSupabaseServerClient();
    if (!supabase) {
      return NextResponse.json(
        { error: "Authentication service is not configured." },
        { status: 500 }
      );
    }

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { error: "Please sign in with Google before purchasing credits or upgrading to Pro." },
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
    const priceId = getStripePriceId(planId);
    const stripe = getStripe();

    const appUrl =
      process.env.NEXT_PUBLIC_APP_URL?.replace(/\/+$/, "") ||
      request.nextUrl.origin;

    // Reuse existing Stripe customer if already linked to this profile
    let stripeCustomerId: string | undefined;
    const admin = getSupabaseAdminClient();
    if (admin) {
      const { data: profile } = await admin
        .from("profiles")
        .select("stripe_customer_id")
        .eq("id", user.id)
        .single();
      if (profile?.stripe_customer_id) {
        stripeCustomerId = profile.stripe_customer_id as string;
      }
    }

    const metadata = {
      userId: user.id,
      planId: plan.id,
      credits: String(plan.credits),
      upgradeToPro: plan.upgradeToPro ? "true" : "false",
    };

    const session = await stripe.checkout.sessions.create({
      mode: plan.mode,
      client_reference_id: user.id,
      customer: stripeCustomerId,
      customer_email: stripeCustomerId ? undefined : user.email ?? undefined,
      line_items: [
        {
          price: priceId,
          quantity: 1,
        },
      ],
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
    const message =
      error instanceof Error ? error.message : "Failed to initialize checkout.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
