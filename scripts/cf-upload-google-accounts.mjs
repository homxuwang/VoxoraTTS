#!/usr/bin/env node
/**
 * Uploads 1 to 10 Google Cloud Service Account JSON files as Base64 Cloudflare Worker Secrets:
 *   GOOGLE_APPLICATION_CREDENTIALS_JSON_1
 *   GOOGLE_APPLICATION_CREDENTIALS_JSON_2
 *   GOOGLE_APPLICATION_CREDENTIALS_JSON_3
 *   ...
 *
 * Usage:
 *   npm run cf:google-accounts -- ./account1.json ./account2.json ./account3.json
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const files = process.argv.slice(2).filter(Boolean);

if (files.length === 0 || files.length > 10) {
  console.error(
    "Usage: npm run cf:google-accounts -- <acct1.json> [acct2.json] [acct3.json] ... (1 to 10 files)"
  );
  process.exit(1);
}

const seenEmails = new Set();
const prepared = [];

for (let i = 0; i < files.length; i++) {
  const filePath = path.resolve(files[i]);
  if (!fs.existsSync(filePath)) {
    console.error(`❌ File not found: ${filePath}`);
    process.exit(1);
  }

  let parsed;
  try {
    const raw = fs.readFileSync(filePath, "utf8").replace(/^\uFEFF/, "").trim();
    parsed = JSON.parse(raw);
  } catch (err) {
    console.error(`❌ Invalid JSON in ${filePath}:`, err.message);
    process.exit(1);
  }

  if (!parsed.client_email || !parsed.private_key) {
    console.error(
      `❌ ${filePath} is missing required "client_email" or "private_key" fields.`
    );
    process.exit(1);
  }

  const emailLower = String(parsed.client_email).trim().toLowerCase();
  if (seenEmails.has(emailLower)) {
    console.error(
      `❌ Duplicate service account detected (${parsed.client_email}) in ${filePath}.`
    );
    process.exit(1);
  }
  seenEmails.add(emailLower);

  // Store only the minimal fields needed (keeps secret compact and avoids extra metadata)
  const minimalJson = JSON.stringify({
    id: `google-${i + 1}`,
    client_email: String(parsed.client_email).trim(),
    private_key: String(parsed.private_key),
  });
  const base64 = Buffer.from(minimalJson, "utf8").toString("base64");

  prepared.push({
    secretName: `GOOGLE_APPLICATION_CREDENTIALS_JSON_${i + 1}`,
    email: parsed.client_email,
    base64,
  });
}

console.log(
  `Uploading ${prepared.length} Google Cloud TTS service account(s) to Cloudflare Workers Secrets...\n`
);

for (const item of prepared) {
  console.log(`-> Setting ${item.secretName} (${item.email})`);
  execFileSync("npx", ["wrangler", "secret", "put", item.secretName], {
    input: `${item.base64}\n`,
    stdio: ["pipe", "inherit", "inherit"],
  });
}

console.log(
  `\n✅ Done! ${prepared.length} accounts configured. Visit /api/health after deploy to confirm googleCloudAccounts === ${prepared.length}.`
);
