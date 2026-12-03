import { NextResponse } from "next/server";
import { getCloudflareBindings } from "@/lib/cloudflare";
import {
  getCurrentMonthKey,
  getMonthlyAccountUsageSummary,
  isD1Configured,
} from "@/lib/db/d1";
import { detectEmailProvider } from "@/lib/email";
import { getAppEnvironment, shouldAllowIndexing } from "@/lib/env";
import {
  loadBreezeAccountPool,
  loadGoogleAccountPool,
  loadMiMoAccountPool,
  loadOpenSourceNodePool,
} from "@/lib/tts";
import { getGoogleFreeQuotaSnapshot } from "@/lib/tts/google-quota";

/**
 * Secret-free deployment diagnostics endpoint.
 * Open GET /api/health after deploying to Cloudflare Workers to verify
 * environment isolation, D1 / R2 / KV bindings, configured multi-account pools, and live monthly balance.
 */
export async function GET() {
  const environment = getAppEnvironment();
  const bindings = await getCloudflareBindings();
  const d1Ready = await isD1Configured();
  const emailOtpProvider = await detectEmailProvider();

  const googleAccounts = loadGoogleAccountPool();
  const openSourceNodes = loadOpenSourceNodePool();
  const mimoAccounts = loadMiMoAccountPool();
  const breezeAccounts = loadBreezeAccountPool();

  const r2Ready = Boolean(
    process.env.R2_PUBLIC_URL &&
      (bindings?.AUDIO_BUCKET ||
        (process.env.R2_ACCESS_KEY_ID &&
          process.env.R2_SECRET_ACCESS_KEY &&
          process.env.R2_BUCKET_NAME))
  );

  const monthKey = getCurrentMonthKey();
  const [monthlyUsage, googleFreeQuota] = await Promise.all([
    getMonthlyAccountUsageSummary(monthKey),
    getGoogleFreeQuotaSnapshot(),
  ]);

  const checks = {
    environment,
    appUrl: process.env.NEXT_PUBLIC_APP_URL ?? null,
    searchIndexingAllowed: shouldAllowIndexing(),
    runtime: bindings ? "cloudflare-workers" : "node",
    bindings: {
      d1: Boolean(bindings?.DB),
      r2: Boolean(bindings?.AUDIO_BUCKET),
      kv: Boolean(bindings?.TTS_CACHE),
      email: Boolean(bindings?.EMAIL),
    },
    storageAndDb: {
      d1Ready,
      r2Ready,
      r2PublicUrl: Boolean(process.env.R2_PUBLIC_URL),
    },
    models: {
      googleCloudTts: googleAccounts.length > 0,
      googleCloudAccounts: googleAccounts.length,
      openSourceTts: openSourceNodes.length > 0,
      openSourceNodes: openSourceNodes.length,
      xiaomiMiMoTts: mimoAccounts.length > 0,
      xiaomiMiMoAccounts: mimoAccounts.length,
      breezeBlueTts: breezeAccounts.length > 0,
      breezeBlueAccounts: breezeAccounts.length,
    },
    googleFreeQuota: {
      month: googleFreeQuota.month,
      enforced: googleFreeQuota.enforced,
      allFreeExhausted: googleFreeQuota.allFreeExhausted,
      resetsAt: googleFreeQuota.resetsAt,
      groups: googleFreeQuota.groups,
    },
    loadBalancer: {
      month: monthKey,
      strategy: "least-monthly-chars-per-sku + auto-failover",
      accounts: monthlyUsage.map((row) => ({
        provider: row.provider,
        bucket: row.bucket,
        accountId: row.account_id,
        charsUsed: row.chars_used,
        requestsCount: row.requests_count,
        inCooldown: row.cooldown_until > Date.now(),
      })),
    },
    securityAndAuth: {
      sessionSecret: Boolean(process.env.AUTH_SESSION_SECRET),
      googleOAuth: Boolean(
        process.env.GOOGLE_OAUTH_CLIENT_ID &&
          process.env.GOOGLE_OAUTH_CLIENT_SECRET
      ),
      githubOAuth: Boolean(
        process.env.GITHUB_OAUTH_CLIENT_ID &&
          process.env.GITHUB_OAUTH_CLIENT_SECRET
      ),
      emailOtpProvider,
      apiErrorAlertEmail: Boolean(
        process.env.ALERT_EMAIL?.trim() || process.env.ADMIN_ALERT_EMAIL?.trim()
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
