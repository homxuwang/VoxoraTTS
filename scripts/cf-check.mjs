import fs from "node:fs";
import path from "node:path";

const wranglerPath = path.join(process.cwd(), "wrangler.jsonc");
const raw = fs.readFileSync(wranglerPath, "utf8");

const placeholders = [
  "REPLACE_WITH_YOUR_D1_DATABASE_ID",
  "REPLACE_WITH_YOUR_KV_NAMESPACE_ID",
  "your-subdomain.workers.dev",
  "audio.yourdomain.com",
];

const found = placeholders.filter((token) => raw.includes(token));

if (found.length > 0) {
  console.error("\n❌ wrangler.jsonc still contains placeholder values:\n");
  for (const item of found) {
    console.error(`   - ${item}`);
  }
  console.error(
    "\n👉 Follow CLOUDFLARE_DEPLOY.md to create D1/R2/KV resources and fill in wrangler.jsonc before deploying.\n"
  );
  process.exit(1);
}

console.log("✅ wrangler.jsonc looks configured and ready for Cloudflare Workers deployment!");
