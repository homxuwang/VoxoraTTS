import { NextResponse } from "next/server";
import { getCloudflareBindings } from "@/lib/cloudflare";
import { isD1Configured } from "@/lib/db/d1";

/**
 * Secret-free deployment diagnostics endpoint.
 * Open GET /api/health after deploying to Cloudflare Workers to verify
 * D1 / R2 / KV bindings and configured TTS / Auth / Billing secrets.
 */
export async function GET() {
  const bindings = await getCloudflareBindings();
  const d1Ready = await isD1Configured();

  const googleTtsReady = Boolean(
    process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON ||
      (process.env.GOOGLE_CLOUD_CLIENT_EMAIL &&
        process.env.GOOGLE_CLOUD_PRIVATE_KEY)
  );

  const r2Ready = Boolean(
    process.env.R2_PUBLIC_URL &&
      (bindings?.AUDIO_BUCKET ||
        (process.env.R2_ACCESS_KEY_ID &&
          process.env.R2_SECRET_ACCESS_KEY &&
          process.env.R2_BUCKET_NAME))
  );

  const checks = {
    runtime: bindings ? "cloudflare-workers" : "node",
    bindings: {
      d1: Boolean(bindings?.DB),
      r2: Boolean(bindings?.AUDIO_BUCKET),
      kv: Boolean(bindings?.TTS_CACHE),
    },
    storageAndDb: {
      d1Ready,
      r2Ready,
      r2PublicUrl: Boolean(process.env.R2_PUBLIC_URL),
    },
    models: {
      googleCloudTts: googleTtsReady,
      openSourceTts: Boolean(process.env.OPENSOURCE_TTS_BASE_URL),
      xiaomiMiMoTts: Boolean(process.env.MIMO_API_KEY),
      breezeBlueTts: Boolean(process.env.BREEZE_API_KEY),
    },
    securityAndAuth: {
      sessionSecret: Boolean(process.env.AUTH_SESSION_SECRET),
      googleOAuth: Boolean(
        process.env.GOOGLE_OAUTH_CLIENT_ID &&
          process.env.GOOGLE_OAUTH_CLIENT_SECRET
      ),
      cloudflareTurnstile: Boolean(
        process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY &&
          process.env.TURNSTILE_SECRET_KEY
      ),
      upstashRedis: Boolean(
        process.env.UPSTASH_REDIS_REST_URL &&
          process.env.UPSTASH_REDIS_REST_TOKEN
      ),
    },
    monetization: {
      stripeCheckout: Boolean(
        process.env.STRIPE_SECRET_KEY && process.env.STRIPE_WEBHOOK_SECRET
      ),
      adsense: Boolean(process.env.NEXT_PUBLIC_ADSENSE_CLIENT_ID),
    },
  };

  const coreReady = d1Ready && r2Ready && checks.securityAndAuth.sessionSecret;

  return NextResponse.json(
    {
      status: coreReady ? "ok" : "needs_configuration",
      timestamp: new Date().toISOString(),
      ...checks,
    },
    { status: 200, headers: { "Cache-Control": "no-store" } }
  );
}
