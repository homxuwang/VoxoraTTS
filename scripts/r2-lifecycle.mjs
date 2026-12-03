#!/usr/bin/env node
/**
 * Applies Cloudflare R2 Object Lifecycle Rules for tiered audio retention:
 * - Free users (`tts/free/`): automatically expired & deleted after 1 day
 * - Paid users (`tts/pro/`):  automatically expired & deleted after 30 days (1 month)
 *
 * Idempotent: safe to run repeatedly in CI/CD (skips rules that already exist).
 *
 * Usage:
 *   npm run r2:lifecycle
 *   npm run r2:lifecycle:staging
 *   node scripts/r2-lifecycle.mjs --env staging
 *   node scripts/r2-lifecycle.mjs my-custom-bucket
 */
import { spawnSync } from "node:child_process";
import { resolveCloudflareTarget } from "./cf-env.mjs";

const positionalBucket = process.argv
  .slice(2)
  .find((arg, idx, arr) => !arg.startsWith("--") && arr[idx - 1] !== "--env");

const target = resolveCloudflareTarget();
const bucket =
  positionalBucket ||
  process.env.CF_R2_BUCKET_NAME ||
  process.env.R2_BUCKET_NAME ||
  target.r2BucketName;

const rules = [
  { id: "expire-free-1d", prefix: "tts/free/", days: "1" },
  { id: "expire-pro-30d", prefix: "tts/pro/", days: "30" },
];

console.log(
  `Ensuring R2 retention lifecycle rules on bucket "${bucket}" [${target.env}]...\n`
);

for (const rule of rules) {
  console.log(
    `-> Ensuring rule "${rule.id}": prefix="${rule.prefix}", expireDays=${rule.days}`
  );
  const res = spawnSync(
    "npx",
    [
      "wrangler",
      "r2",
      "bucket",
      "lifecycle",
      "add",
      bucket,
      rule.id,
      rule.prefix,
      "--expire-days",
      rule.days,
      "-y",
    ],
    { encoding: "utf8" }
  );

  if (res.status === 0) {
    if (res.stdout) process.stdout.write(res.stdout);
    continue;
  }

  const combined = `${res.stdout || ""}\n${res.stderr || ""}`;
  if (/already exists|duplicate|rule ids must be unique|code:\s*10061/i.test(combined)) {
    console.log(`   ℹ️  Rule "${rule.id}" already exists; keeping existing rule.`);
    continue;
  }

  if (res.stdout) process.stdout.write(res.stdout);
  if (res.stderr) process.stderr.write(res.stderr);
  process.exit(res.status ?? 1);
}

console.log(`\n✅ R2 lifecycle rules ready on "${bucket}" (Free: 1 day, Paid: 30 days).`);
