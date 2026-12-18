#!/usr/bin/env node
/**
 * Patches the ephemeral local working copy of `wrangler.jsonc` during CI/CD
 * for the active target environment (`production` or `staging`) using
 * environment variables from GitHub Actions Secrets/Variables.
 *
 * Keeps the committed `wrangler.jsonc` in a public repository 100% generic so
 * anyone who clones or forks the repo is unaffected and no personal IDs leak.
 */
import fs from "node:fs";
import path from "node:path";
import { resolveCloudflareTarget } from "./cf-env.mjs";

const target = resolveCloudflareTarget();
const wranglerPath = path.resolve(process.cwd(), "wrangler.jsonc");
const raw = fs.readFileSync(wranglerPath, "utf8");
const config = JSON.parse(raw);

const d1DatabaseId = process.env.CF_D1_DATABASE_ID?.trim();
const kvNamespaceId = process.env.CF_KV_NAMESPACE_ID?.trim();
const appUrl = process.env.NEXT_PUBLIC_APP_URL?.trim();
const prodUrl = process.env.NEXT_PUBLIC_PROD_URL?.trim();
const r2PublicUrl = process.env.R2_PUBLIC_URL?.trim();
const turnstileSiteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim();
const adsenseClientId = process.env.NEXT_PUBLIC_ADSENSE_CLIENT_ID?.trim();
const gaMeasurementId = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID?.trim();
const googleVerification = process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION?.trim();
const bingVerification = process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION?.trim();
const baiduVerification = process.env.NEXT_PUBLIC_BAIDU_SITE_VERIFICATION?.trim();
const enableEmailBinding = process.env.CF_ENABLE_EMAIL_BINDING?.trim() === "true";

// Apply resolved environment-specific Cloudflare resource names and IDs to top-level config
// and strip nested `env` blocks from the ephemeral CI copy so `opennextjs-cloudflare deploy`
// deploys cleanly to the single target environment without Wrangler env-inheritance ambiguity.
config.name = target.workerName;
delete config.env;

if (Array.isArray(config.d1_databases) && config.d1_databases[0]) {
  config.d1_databases[0].database_name = target.d1Name;
  if (d1DatabaseId) {
    config.d1_databases[0].database_id = d1DatabaseId;
  }
}

if (Array.isArray(config.r2_buckets) && config.r2_buckets[0]) {
  config.r2_buckets[0].bucket_name = target.r2BucketName;
}

if (Array.isArray(config.kv_namespaces) && config.kv_namespaces[0] && kvNamespaceId) {
  config.kv_namespaces[0].id = kvNamespaceId;
}

config.vars = config.vars || {};
config.vars.NEXT_PUBLIC_APP_ENV = target.env;

if (appUrl) {
  config.vars.NEXT_PUBLIC_APP_URL = appUrl.replace(/\/+$/, "");
}
if (prodUrl) {
  config.vars.NEXT_PUBLIC_PROD_URL = prodUrl.replace(/\/+$/, "");
}
if (r2PublicUrl) {
  config.vars.R2_PUBLIC_URL = r2PublicUrl.replace(/\/+$/, "");
}
if (turnstileSiteKey) {
  config.vars.NEXT_PUBLIC_TURNSTILE_SITE_KEY = turnstileSiteKey;
}
if (adsenseClientId && target.isProduction) {
  config.vars.NEXT_PUBLIC_ADSENSE_CLIENT_ID = adsenseClientId;
} else if (target.isStaging) {
  delete config.vars.NEXT_PUBLIC_ADSENSE_CLIENT_ID;
}
if (gaMeasurementId && target.isProduction) {
  config.vars.NEXT_PUBLIC_GA_MEASUREMENT_ID = gaMeasurementId;
} else if (target.isStaging) {
  delete config.vars.NEXT_PUBLIC_GA_MEASUREMENT_ID;
}
if (target.isProduction) {
  if (googleVerification) config.vars.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION = googleVerification;
  if (bingVerification) config.vars.NEXT_PUBLIC_BING_SITE_VERIFICATION = bingVerification;
  if (baiduVerification) config.vars.NEXT_PUBLIC_BAIDU_SITE_VERIFICATION = baiduVerification;
} else {
  delete config.vars.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION;
  delete config.vars.NEXT_PUBLIC_BING_SITE_VERIFICATION;
  delete config.vars.NEXT_PUBLIC_BAIDU_SITE_VERIFICATION;
}

if (enableEmailBinding) {
  config.send_email = [{ name: "EMAIL" }];
}

fs.writeFileSync(wranglerPath, `${JSON.stringify(config, null, 2)}\n`, "utf8");

console.log(`✅ Prepared ephemeral wrangler.jsonc for [${target.env.toUpperCase()}] deployment:`);
console.log(`   - environment: ${target.env}`);
console.log(`   - worker: ${config.name}`);
console.log(`   - d1_database_name: ${config.d1_databases?.[0]?.database_name}`);
console.log(`   - r2_bucket_name: ${config.r2_buckets?.[0]?.bucket_name}`);
console.log(`   - NEXT_PUBLIC_APP_URL: ${config.vars.NEXT_PUBLIC_APP_URL}`);
console.log(`   - R2_PUBLIC_URL: ${config.vars.R2_PUBLIC_URL}`);
console.log(`   - send_email binding: ${enableEmailBinding ? "enabled" : "disabled"}`);
