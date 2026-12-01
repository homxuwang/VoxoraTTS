#!/usr/bin/env node
/**
 * Applies Cloudflare R2 Object Lifecycle Rules for tiered audio retention:
 * - Free users (`tts/free/`): automatically expired & deleted after 1 day
 * - Paid users (`tts/pro/`):  automatically expired & deleted after 30 days (1 month)
 *
 * Usage:
 *   npm run r2:lifecycle
 *   node scripts/r2-lifecycle.mjs my-custom-bucket
 */
import { execFileSync } from "node:child_process";

const bucket =
  process.argv[2] || process.env.R2_BUCKET_NAME || "voxora-tts-audio";

const rules = [
  { id: "expire-free-1d", prefix: "tts/free/", days: "1" },
  { id: "expire-pro-30d", prefix: "tts/pro/", days: "30" },
];

console.log(`Applying R2 retention lifecycle rules on bucket "${bucket}"...\n`);

for (const rule of rules) {
  console.log(
    `-> Adding rule "${rule.id}": prefix="${rule.prefix}", expireDays=${rule.days}`
  );
  execFileSync(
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
    { stdio: "inherit" }
  );
}

console.log("\n✅ R2 lifecycle rules configured (Free: 1 day, Paid: 30 days).");
