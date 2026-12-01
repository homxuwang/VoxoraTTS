#!/usr/bin/env node
/**
 * Patches the ephemeral local working copy of `wrangler.jsonc` during CI/CD
 * using environment variables from GitHub Actions Secrets/Variables.
 *
 * Keeps the committed `wrangler.jsonc` in a public repository 100% generic so
 * anyone who clones or forks the repo is unaffected and no personal IDs leak.
 */
import fs from "node:fs";
import path from "node:path";

const wranglerPath = path.resolve(process.cwd(), "wrangler.jsonc");
const raw = fs.readFileSync(wranglerPath, "utf8");
const config = JSON.parse(raw);

const d1DatabaseId = process.env.CF_D1_DATABASE_ID?.trim();
const kvNamespaceId = process.env.CF_KV_NAMESPACE_ID?.trim();
const appUrl = process.env.NEXT_PUBLIC_APP_URL?.trim();
const r2PublicUrl = process.env.R2_PUBLIC_URL?.trim();

const workerName = process.env.CF_WORKER_NAME?.trim();
const d1DatabaseName = process.env.CF_D1_DATABASE_NAME?.trim();
const r2BucketName = process.env.CF_R2_BUCKET_NAME?.trim();
const turnstileSiteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim();
const adsenseClientId = process.env.NEXT_PUBLIC_ADSENSE_CLIENT_ID?.trim();
const enableEmailBinding = process.env.CF_ENABLE_EMAIL_BINDING?.trim() === "true";

if (workerName) {
  config.name = workerName;
}

if (Array.isArray(config.d1_databases) && config.d1_databases[0]) {
  if (d1DatabaseName) {
    config.d1_databases[0].database_name = d1DatabaseName;
  }
  if (d1DatabaseId) {
    config.d1_databases[0].database_id = d1DatabaseId;
  }
}

if (Array.isArray(config.r2_buckets) && config.r2_buckets[0] && r2BucketName) {
  config.r2_buckets[0].bucket_name = r2BucketName;
}

if (Array.isArray(config.kv_namespaces) && config.kv_namespaces[0] && kvNamespaceId) {
  config.kv_namespaces[0].id = kvNamespaceId;
}

config.vars = config.vars || {};
if (appUrl) {
  config.vars.NEXT_PUBLIC_APP_URL = appUrl.replace(/\/+$/, "");
}
if (r2PublicUrl) {
  config.vars.R2_PUBLIC_URL = r2PublicUrl.replace(/\/+$/, "");
}
if (turnstileSiteKey) {
  config.vars.NEXT_PUBLIC_TURNSTILE_SITE_KEY = turnstileSiteKey;
}
if (adsenseClientId) {
  config.vars.NEXT_PUBLIC_ADSENSE_CLIENT_ID = adsenseClientId;
}

if (enableEmailBinding) {
  config.send_email = [{ name: "EMAIL" }];
}

fs.writeFileSync(wranglerPath, `${JSON.stringify(config, null, 2)}\n`, "utf8");

console.log("✅ Prepared ephemeral wrangler.jsonc for deployment:");
console.log(`   - worker: ${config.name}`);
console.log(`   - d1_database_name: ${config.d1_databases?.[0]?.database_name}`);
console.log(`   - r2_bucket_name: ${config.r2_buckets?.[0]?.bucket_name}`);
console.log(`   - NEXT_PUBLIC_APP_URL: ${config.vars.NEXT_PUBLIC_APP_URL}`);
console.log(`   - R2_PUBLIC_URL: ${config.vars.R2_PUBLIC_URL}`);
console.log(`   - send_email binding: ${enableEmailBinding ? "enabled" : "disabled"}`);
