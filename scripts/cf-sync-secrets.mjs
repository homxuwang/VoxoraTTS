#!/usr/bin/env node
/**
 * Syncs any non-empty runtime Secrets from CI environment (GitHub Actions Secrets)
 * into Cloudflare Workers via `wrangler secret bulk` over stdin.
 *
 * - Never writes secrets to disk or prints secret values.
 * - Empty/unset variables are skipped so any secrets already configured directly
 *   in Cloudflare Dashboard are preserved untouched.
 */
import { execFileSync } from "node:child_process";

const ALLOWED_SECRET_KEYS = [
  // Core Auth & Security
  "AUTH_SESSION_SECRET",
  "TURNSTILE_SECRET_KEY",
  "GOOGLE_OAUTH_CLIENT_ID",
  "GOOGLE_OAUTH_CLIENT_SECRET",
  "GITHUB_OAUTH_CLIENT_ID",
  "GITHUB_OAUTH_CLIENT_SECRET",
  // Email OTP Verification
  "EMAIL_FROM",
  "CLOUDFLARE_EMAIL_API_TOKEN",
  "RESEND_API_KEY",
  // Google Cloud TTS (API Keys & Service Account JSON Pools)
  "GOOGLE_TTS_API_KEYS",
  "GOOGLE_TTS_API_KEY",
  "GOOGLE_TTS_API_KEY_1",
  "GOOGLE_TTS_API_KEY_2",
  "GOOGLE_TTS_API_KEY_3",
  "GOOGLE_CLOUD_API_KEYS",
  "GOOGLE_CLOUD_API_KEY",
  "GOOGLE_APPLICATION_CREDENTIALS_JSON",
  "GOOGLE_APPLICATION_CREDENTIALS_JSON_1",
  "GOOGLE_APPLICATION_CREDENTIALS_JSON_2",
  "GOOGLE_APPLICATION_CREDENTIALS_JSON_3",
  "GOOGLE_CLOUD_CREDENTIALS_POOL",
  "GOOGLE_CLOUD_CLIENT_EMAIL",
  "GOOGLE_CLOUD_PRIVATE_KEY",
  "GOOGLE_CLOUD_CLIENT_EMAIL_1",
  "GOOGLE_CLOUD_PRIVATE_KEY_1",
  "GOOGLE_CLOUD_CLIENT_EMAIL_2",
  "GOOGLE_CLOUD_PRIVATE_KEY_2",
  "GOOGLE_CLOUD_CLIENT_EMAIL_3",
  "GOOGLE_CLOUD_PRIVATE_KEY_3",
  // Open-Source TTS Fallback
  "OPENSOURCE_TTS_BASE_URL",
  "OPENSOURCE_TTS_BASE_URLS",
  "OPENSOURCE_TTS_API_KEY",
  "OPENSOURCE_TTS_MODEL",
  // Paid TTS Models
  "MIMO_API_KEY",
  "MIMO_API_KEYS",
  "BREEZE_API_KEY",
  "BREEZE_API_KEYS",
  // Stripe Billing & Optional Redis
  "STRIPE_SECRET_KEY",
  "STRIPE_WEBHOOK_SECRET",
  "STRIPE_PRICE_CREDITS_500",
  "STRIPE_PRICE_CREDITS_2000",
  "STRIPE_PRICE_PRO_MONTHLY",
  "UPSTASH_REDIS_REST_URL",
  "UPSTASH_REDIS_REST_TOKEN",
];

const payload = {};
for (const key of ALLOWED_SECRET_KEYS) {
  const value = process.env[key];
  if (typeof value === "string" && value.trim().length > 0) {
    payload[key] = value.trim();
  }
}

const keys = Object.keys(payload);
if (keys.length === 0) {
  console.log(
    "ℹ️  No runtime secrets provided in CI environment; preserving existing Cloudflare Dashboard secrets."
  );
  process.exit(0);
}

console.log(
  `Syncing ${keys.length} runtime secret(s) to Cloudflare Workers via wrangler secret bulk:`
);
for (const k of keys) {
  console.log(`   - ${k}`);
}

execFileSync("npx", ["wrangler", "secret", "bulk"], {
  input: JSON.stringify(payload),
  stdio: ["pipe", "inherit", "inherit"],
});

console.log("✅ Runtime secrets synced.");
