#!/usr/bin/env node
/**
 * Syncs any non-empty runtime Secrets from CI environment (GitHub Actions Secrets)
 * into the target Cloudflare Worker (`production` or `staging`) via `wrangler secret bulk`.
 *
 * - Never writes secrets to disk or prints secret values.
 * - Empty/unset variables are skipped so any secrets already configured directly
 *   in Cloudflare Dashboard are preserved untouched.
 */
import { execFileSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { resolveCloudflareTarget } from "./cf-env.mjs";

const ALLOWED_SECRET_KEYS = [
  // Core Auth & Security
  "AUTH_SESSION_SECRET",
  "TURNSTILE_SECRET_KEY",
  "GOOGLE_OAUTH_CLIENT_ID",
  "GOOGLE_OAUTH_CLIENT_SECRET",
  "GITHUB_OAUTH_CLIENT_ID",
  "GITHUB_OAUTH_CLIENT_SECRET",
  "ADMIN_EMAILS",
  // Email OTP Verification & API Error Alerts
  "EMAIL_FROM",
  "CLOUDFLARE_EMAIL_API_TOKEN",
  "RESEND_API_KEY",
  "ALERT_EMAIL",
  "ADMIN_ALERT_EMAIL",
  "ALERT_COOLDOWN_SECONDS",
  // Google Cloud TTS (API Keys & Service Account JSON Pools)
  "GOOGLE_TTS_API_KEYS",
  "GOOGLE_TTS_API_KEY",
  "GOOGLE_TTS_API_KEY_1",
  "GOOGLE_TTS_API_KEY_2",
  "GOOGLE_TTS_API_KEY_3",
  "GOOGLE_FREE_LIMIT_CHIRP3_HD",
  "GOOGLE_FREE_LIMIT_NEURAL2",
  "GOOGLE_FREE_LIMIT_WAVENET",
  "GOOGLE_QUOTA_ENFORCE",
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
  "MIMO_API_BASE_URL",
  "MIMO_TTS_MODEL",
  "BREEZE_API_KEY",
  "BREEZE_API_KEYS",
  "BREEZE_API_BASE_URL",
  // Stripe Billing & Optional Redis
  "STRIPE_SECRET_KEY",
  "STRIPE_WEBHOOK_SECRET",
  "STRIPE_PRICE_CREDITS_500",
  "STRIPE_PRICE_CREDITS_2000",
  "STRIPE_PRICE_PRO_MONTHLY",
  "UPSTASH_REDIS_REST_URL",
  "UPSTASH_REDIS_REST_TOKEN",
];

const target = resolveCloudflareTarget();

async function workerHasSecret(secretName) {
  const token = process.env.CLOUDFLARE_API_TOKEN?.trim();
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID?.trim();
  if (!token || !accountId) return false;

  try {
    const res = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${accountId}/workers/scripts/${encodeURIComponent(target.workerName)}/secrets`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    if (!res.ok) return false;
    const json = await res.json();
    const list = Array.isArray(json.result) ? json.result : [];
    return list.some((item) => item?.name === secretName);
  } catch {
    return false;
  }
}

function shouldPassWranglerEnvFlag() {
  if (!target.isStaging) return false;
  try {
    const wranglerPath = path.resolve(process.cwd(), "wrangler.jsonc");
    const parsed = JSON.parse(fs.readFileSync(wranglerPath, "utf8"));
    return Boolean(parsed?.env?.staging);
  } catch {
    return false;
  }
}

async function main() {
  const payload = {};
  for (const key of ALLOWED_SECRET_KEYS) {
    const value = process.env[key];
    if (typeof value === "string" && value.trim().length > 0) {
      payload[key] = value.trim();
    }
  }

  // In staging, if Cloudflare's official always-pass test Turnstile site key is configured,
  // pair it with the matching official test secret so staging never fails hostname checks.
  const turnstileSiteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim();
  if (
    target.isStaging &&
    turnstileSiteKey === "1x00000000000000000000AA"
  ) {
    payload.TURNSTILE_SECRET_KEY = "1x0000000000000000000000000000000AA";
    console.log(
      "🧪 Staging Turnstile test site key detected; pairing with Cloudflare always-pass test secret."
    );
  }

  // Ensure AUTH_SESSION_SECRET exists on first deploy without rotating an already-set secret.
  if (!payload.AUTH_SESSION_SECRET) {
    const alreadyExists = await workerHasSecret("AUTH_SESSION_SECRET");
    if (alreadyExists) {
      console.log(
        `ℹ️  AUTH_SESSION_SECRET already exists on worker "${target.workerName}"; keeping existing value.`
      );
    } else {
      payload.AUTH_SESSION_SECRET = crypto.randomBytes(32).toString("hex");
      console.log(
        `🔐 Auto-generated a secure 64-char AUTH_SESSION_SECRET for "${target.workerName}".`
      );
    }
  }

  const keys = Object.keys(payload);
  if (keys.length === 0) {
    console.log(
      `ℹ️  No runtime secrets to update for "${target.workerName}"; preserving existing Cloudflare Dashboard secrets.`
    );
    process.exit(0);
  }

  console.log(
    `Syncing ${keys.length} runtime secret(s) to worker "${target.workerName}" [${target.env}] via wrangler secret bulk:`
  );
  for (const k of keys) {
    console.log(`   - ${k}`);
  }

  const wranglerArgs = ["wrangler", "secret", "bulk"];
  if (shouldPassWranglerEnvFlag()) {
    wranglerArgs.push("--env", "staging");
  }

  execFileSync("npx", wranglerArgs, {
    input: JSON.stringify(payload),
    stdio: ["pipe", "inherit", "inherit"],
  });

  console.log(`✅ Runtime secrets synced to "${target.workerName}".`);
}

main().catch((err) => {
  console.error(`❌ Failed to sync secrets: ${err.message}`);
  process.exit(1);
});
