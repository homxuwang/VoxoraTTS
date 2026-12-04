#!/usr/bin/env node
/**
 * Automatically ensures all required Cloudflare resources exist for the target
 * VoxoraTTS environment (`production` or `staging`) using only
 * `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`:
 *
 * 1. D1 database (`voxora-tts-db` / `voxora-tts-db-staging`)       -> CF_D1_DATABASE_ID
 * 2. KV namespace (`TTS_CACHE` / `TTS_CACHE_STAGING`)              -> CF_KV_NAMESPACE_ID
 * 3. R2 bucket (`voxora-tts-audio` / `voxora-tts-audio-staging`)   -> r2.dev + browser CORS
 * 4. Workers subdomain                                             -> NEXT_PUBLIC_APP_URL
 *
 * Outputs resolved values into `$GITHUB_ENV` and `$GITHUB_OUTPUT` when running in
 * GitHub Actions so subsequent steps (`cf-prepare-wrangler.mjs`, `cf:deploy`) pick
 * them up while keeping committed `wrangler.jsonc` 100% clean in public repositories.
 */
import fs from "node:fs";
import { resolveCloudflareTarget } from "./cf-env.mjs";

const API_BASE = "https://api.cloudflare.com/client/v4";

const apiToken = process.env.CLOUDFLARE_API_TOKEN?.trim();
const accountId = process.env.CLOUDFLARE_ACCOUNT_ID?.trim();

if (!apiToken || !accountId) {
  console.error(
    "❌ Missing CLOUDFLARE_API_TOKEN or CLOUDFLARE_ACCOUNT_ID in environment."
  );
  console.error(
    "👉 Add both Secrets in GitHub: Settings → Secrets and variables → Actions → Secrets."
  );
  process.exit(1);
}

const target = resolveCloudflareTarget();
const { env: deployEnv, workerName, d1Name, kvTitle, r2BucketName } = target;

async function cfRequest(method, endpoint, body, { allowNotFound = false } = {}) {
  const res = await fetch(`${API_BASE}${endpoint}`, {
    method,
    headers: {
      Authorization: `Bearer ${apiToken}`,
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });

  if (allowNotFound && res.status === 404) {
    return null;
  }

  let json;
  try {
    json = await res.json();
  } catch {
    throw new Error(
      `Cloudflare API ${method} ${endpoint} returned HTTP ${res.status} (non-JSON).`
    );
  }

  if (!res.ok || json.success === false) {
    const errText =
      Array.isArray(json.errors) && json.errors.length > 0
        ? json.errors.map((e) => `${e.code}: ${e.message}`).join("; ")
        : `HTTP ${res.status}`;
    throw new Error(`Cloudflare API ${method} ${endpoint} failed: ${errText}`);
  }

  return json.result;
}

async function ensureD1Database() {
  const existingId = process.env.CF_D1_DATABASE_ID?.trim();
  if (existingId && !existingId.includes("REPLACE_WITH")) {
    console.log(`✅ Using provided D1 database ID for "${d1Name}".`);
    return existingId;
  }

  console.log(`🔎 Checking D1 database "${d1Name}"...`);
  const list = await cfRequest(
    "GET",
    `/accounts/${accountId}/d1/database?name=${encodeURIComponent(d1Name)}&per_page=100`
  );
  const found = Array.isArray(list)
    ? list.find((db) => db.name === d1Name)
    : null;

  if (found?.uuid) {
    console.log(`✅ Found existing D1 database "${d1Name}".`);
    return found.uuid;
  }

  console.log(`🛠️  Creating D1 database "${d1Name}"...`);
  const created = await cfRequest(
    "POST",
    `/accounts/${accountId}/d1/database`,
    { name: d1Name }
  );
  if (!created?.uuid) {
    throw new Error(`Failed to obtain UUID after creating D1 database "${d1Name}".`);
  }
  console.log(`✅ Created D1 database "${d1Name}".`);
  return created.uuid;
}

async function ensureKvNamespace() {
  const existingId = process.env.CF_KV_NAMESPACE_ID?.trim();
  if (existingId && !existingId.includes("REPLACE_WITH")) {
    console.log(`✅ Using provided KV namespace ID for "${kvTitle}".`);
    return existingId;
  }

  console.log(`🔎 Checking KV namespace "${kvTitle}"...`);
  const list = await cfRequest(
    "GET",
    `/accounts/${accountId}/storage/kv/namespaces?per_page=100`
  );
  const found = Array.isArray(list)
    ? list.find(
        (ns) =>
          ns.title === kvTitle || ns.title === `${workerName}-${kvTitle}`
      )
    : null;

  if (found?.id) {
    console.log(`✅ Found existing KV namespace "${found.title}".`);
    return found.id;
  }

  console.log(`🛠️  Creating KV namespace "${kvTitle}"...`);
  const created = await cfRequest(
    "POST",
    `/accounts/${accountId}/storage/kv/namespaces`,
    { title: kvTitle }
  );
  if (!created?.id) {
    throw new Error(`Failed to obtain ID after creating KV namespace "${kvTitle}".`);
  }
  console.log(`✅ Created KV namespace "${kvTitle}".`);
  return created.id;
}

async function ensureR2BucketAndPublicUrl() {
  console.log(`🔎 Checking R2 bucket "${r2BucketName}"...`);
  const existing = await cfRequest(
    "GET",
    `/accounts/${accountId}/r2/buckets/${encodeURIComponent(r2BucketName)}`,
    undefined,
    { allowNotFound: true }
  );

  if (existing) {
    console.log(`✅ Found existing R2 bucket "${r2BucketName}".`);
  } else {
    console.log(`🛠️  Creating R2 bucket "${r2BucketName}"...`);
    await cfRequest("POST", `/accounts/${accountId}/r2/buckets`, {
      name: r2BucketName,
    });
    console.log(`✅ Created R2 bucket "${r2BucketName}".`);
  }

  const providedPublicUrl = process.env.R2_PUBLIC_URL?.trim();
  const prodUrl = (process.env.NEXT_PUBLIC_PROD_URL?.trim() || "https://voxoratts.com")
    .replace(/\/+$/, "")
    .toLowerCase();
  let prodHost = "voxoratts.com";
  try {
    prodHost = new URL(prodUrl).hostname;
  } catch {
    // keep default
  }

  const isAutoOrPlaceholderR2 =
    !providedPublicUrl ||
    providedPublicUrl.toLowerCase() === "auto" ||
    providedPublicUrl.includes("audio.yourdomain.com") ||
    providedPublicUrl.includes("audio-staging.yourdomain.com");

  const isInheritedProdR2InStaging =
    target.isStaging &&
    Boolean(providedPublicUrl) &&
    providedPublicUrl.toLowerCase().includes(`audio.${prodHost}`);

  if (!isAutoOrPlaceholderR2 && !isInheritedProdR2InStaging) {
    const normalized = providedPublicUrl.replace(/\/+$/, "");
    console.log(`✅ Using provided R2_PUBLIC_URL: ${normalized}`);
    return normalized;
  }

  if (isInheritedProdR2InStaging) {
    console.log(
      `ℹ️  Staging inherited production R2_PUBLIC_URL ("${providedPublicUrl}"); auto-resolving isolated r2.dev domain for "${r2BucketName}"...`
    );
  }

  console.log(`🌐 Ensuring r2.dev Public Development URL on "${r2BucketName}"...`);
  let managed = await cfRequest(
    "GET",
    `/accounts/${accountId}/r2/buckets/${encodeURIComponent(r2BucketName)}/domains/managed`,
    undefined,
    { allowNotFound: true }
  );

  if (!managed?.enabled || !managed?.domain) {
    managed = await cfRequest(
      "PUT",
      `/accounts/${accountId}/r2/buckets/${encodeURIComponent(r2BucketName)}/domains/managed`,
      { enabled: true }
    );
  }

  if (!managed?.domain) {
    throw new Error(
      `Could not obtain r2.dev public domain for bucket "${r2BucketName}". Please enable Public Access in Cloudflare R2 settings or set R2_PUBLIC_URL.`
    );
  }

  const r2Url = `https://${managed.domain.replace(/^https?:\/\//, "").replace(/\/+$/, "")}`;
  console.log(`✅ R2 public URL ready: ${r2Url}`);
  return r2Url;
}

async function ensureAppUrl() {
  const provided = process.env.NEXT_PUBLIC_APP_URL?.trim();
  const prodUrl = (process.env.NEXT_PUBLIC_PROD_URL?.trim() || "https://voxoratts.com")
    .replace(/\/+$/, "")
    .toLowerCase();

  const isAutoOrPlaceholderApp =
    !provided ||
    provided.toLowerCase() === "auto" ||
    provided.includes("your-subdomain.workers.dev");

  const isInheritedProdUrlInStaging =
    target.isStaging &&
    Boolean(provided) &&
    provided.replace(/\/+$/, "").toLowerCase() === prodUrl;

  if (!isAutoOrPlaceholderApp && !isInheritedProdUrlInStaging) {
    const normalized = provided.replace(/\/+$/, "");
    console.log(`✅ Using provided NEXT_PUBLIC_APP_URL: ${normalized}`);
    return normalized;
  }

  if (isInheritedProdUrlInStaging) {
    console.log(
      `ℹ️  Staging inherited production NEXT_PUBLIC_APP_URL ("${provided}"); auto-detecting isolated workers.dev URL for "${workerName}"...`
    );
  }

  console.log(`🔎 Auto-detecting Cloudflare workers.dev subdomain...`);
  const result = await cfRequest(
    "GET",
    `/accounts/${accountId}/workers/subdomain`,
    undefined,
    { allowNotFound: true }
  );

  if (!result?.subdomain) {
    throw new Error(
      "Your Cloudflare account does not have a workers.dev subdomain initialized yet. " +
        "Open Cloudflare Dashboard → Workers & Pages (it will auto-create your workers.dev subdomain), " +
        "or set NEXT_PUBLIC_APP_URL in GitHub Variables."
    );
  }

  const appUrl = `https://${workerName}.${result.subdomain}.workers.dev`;
  console.log(`✅ Auto-detected NEXT_PUBLIC_APP_URL: ${appUrl}`);
  return appUrl;
}

async function ensureR2Cors(appUrl) {
  const origins = Array.from(
    new Set([appUrl.replace(/\/+$/, ""), "http://localhost:3000"])
  );
  console.log(`🔧 Applying R2 CORS policy on "${r2BucketName}" for: ${origins.join(", ")}`);
  try {
    await cfRequest(
      "PUT",
      `/accounts/${accountId}/r2/buckets/${encodeURIComponent(r2BucketName)}/cors`,
      {
        rules: [
          {
            allowed: {
              origins,
              methods: ["GET", "HEAD"],
              headers: ["*"],
            },
            exposeHeaders: [
              "ETag",
              "Content-Length",
              "Content-Type",
              "Accept-Ranges",
              "Content-Range",
            ],
            maxAgeSeconds: 86400,
          },
        ],
      }
    );
    console.log(`✅ R2 CORS policy applied.`);
  } catch (err) {
    console.warn(
      `⚠️  Could not auto-apply R2 CORS policy (non-fatal, you can also configure CORS in R2 Bucket Settings): ${err.message}`
    );
  }
}

function appendGithubFile(filePath, entries) {
  if (!filePath) return;
  const lines = Object.entries(entries)
    .filter(([, value]) => typeof value === "string" && value.length > 0)
    .map(([key, value]) => `${key}=${value}`);
  if (lines.length > 0) {
    fs.appendFileSync(filePath, `${lines.join("\n")}\n`, "utf8");
  }
}

async function main() {
  console.log(
    `🚀 Bootstrapping Cloudflare resources for VoxoraTTS [${deployEnv.toUpperCase()}]...\n`
  );
  console.log(`   - target env: ${deployEnv}`);
  console.log(`   - worker:     ${workerName}`);
  console.log(`   - D1 DB:      ${d1Name}`);
  console.log(`   - R2 bucket:  ${r2BucketName}`);
  console.log(`   - KV title:   ${kvTitle}\n`);

  const d1Id = await ensureD1Database();
  const kvId = await ensureKvNamespace();
  if (process.env.GITHUB_ACTIONS === "true") {
    console.log(`::add-mask::${d1Id}`);
    console.log(`::add-mask::${kvId}`);
  }
  const r2PublicUrl = await ensureR2BucketAndPublicUrl();
  const appUrl = await ensureAppUrl();
  await ensureR2Cors(appUrl);

  let resolvedTurnstileSiteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() || "";
  if (
    target.isStaging &&
    /\.workers\.dev$/i.test(new URL(appUrl).hostname) &&
    process.env.CF_STAGING_USE_PROD_TURNSTILE !== "true"
  ) {
    resolvedTurnstileSiteKey = "1x00000000000000000000AA";
    console.log(
      "🧪 Staging runs on *.workers.dev; using Cloudflare always-pass Turnstile test site key."
    );
  }

  appendGithubFile(process.env.GITHUB_ENV, {
    DEPLOY_ENV: deployEnv,
    NEXT_PUBLIC_APP_ENV: deployEnv,
    CF_WORKER_NAME: workerName,
    CF_D1_DATABASE_NAME: d1Name,
    CF_R2_BUCKET_NAME: r2BucketName,
    CF_KV_NAMESPACE_TITLE: kvTitle,
    CF_D1_DATABASE_ID: d1Id,
    CF_KV_NAMESPACE_ID: kvId,
    R2_PUBLIC_URL: r2PublicUrl,
    NEXT_PUBLIC_APP_URL: appUrl,
    ...(resolvedTurnstileSiteKey
      ? { NEXT_PUBLIC_TURNSTILE_SITE_KEY: resolvedTurnstileSiteKey }
      : {}),
  });

  appendGithubFile(process.env.GITHUB_OUTPUT, {
    app_url: appUrl,
    r2_public_url: r2PublicUrl,
    worker_name: workerName,
    d1_database_name: d1Name,
    r2_bucket_name: r2BucketName,
  });

  console.log(`\n✅ Cloudflare resource bootstrap complete for [${deployEnv}]!`);
}

main().catch((err) => {
  console.error(`\n❌ Bootstrap failed: ${err.message}`);
  process.exit(1);
});
