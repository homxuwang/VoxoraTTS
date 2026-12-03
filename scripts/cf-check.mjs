#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { parseDeployEnv } from "./cf-env.mjs";

const env = parseDeployEnv();
const wranglerPath = path.join(process.cwd(), "wrangler.jsonc");
const raw = fs.readFileSync(wranglerPath, "utf8");
const config = JSON.parse(raw);

// Inspect the target environment section (in CI, `cf-prepare-wrangler.mjs` flattens into top-level)
const section =
  env === "staging" && config.env?.staging ? config.env.staging : config;
const serialized = JSON.stringify(section);

const placeholders = [
  "REPLACE_WITH_YOUR_D1_DATABASE_ID",
  "REPLACE_WITH_YOUR_STAGING_D1_DATABASE_ID",
  "REPLACE_WITH_YOUR_KV_NAMESPACE_ID",
  "REPLACE_WITH_YOUR_STAGING_KV_NAMESPACE_ID",
  "your-subdomain.workers.dev",
  "audio.yourdomain.com",
  "audio-staging.yourdomain.com",
];

const found = placeholders.filter((token) => serialized.includes(token));

if (found.length > 0) {
  console.error(
    `\n❌ wrangler.jsonc [${env}] still contains placeholder values:\n`
  );
  for (const item of found) {
    console.error(`   - ${item}`);
  }
  console.error(
    "\n👉 Follow CLOUDFLARE_DEPLOY.md to create D1/R2/KV resources or deploy via GitHub Actions.\n"
  );
  process.exit(1);
}

console.log(
  `✅ wrangler.jsonc [${env}] (${section.name || config.name}) is configured and ready for Cloudflare Workers deployment!`
);
