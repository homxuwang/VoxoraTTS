/**
 * Shared environment resolver for VoxoraTTS Cloudflare Workers multi-environment deploys.
 *
 * Supported targets:
 * - `production` (default): `voxora-tts` / `voxora-tts-db` / `voxora-tts-audio` / `TTS_CACHE`
 * - `staging` (test):       `voxora-tts-staging` / `voxora-tts-db-staging` / `voxora-tts-audio-staging` / `TTS_CACHE_STAGING`
 *
 * Resolution priority:
 *   1. CLI flag `--env <production|staging>`
 *   2. `DEPLOY_ENV` or `NEXT_PUBLIC_APP_ENV` or `APP_ENV`
 *   3. Defaults to `"production"` for full backwards compatibility
 */

export function parseDeployEnv(argv = process.argv.slice(2)) {
  let raw = "";
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--env" && argv[i + 1]) {
      raw = argv[i + 1];
      break;
    }
    if (arg.startsWith("--env=")) {
      raw = arg.slice("--env=".length);
      break;
    }
  }

  if (!raw) {
    raw =
      process.env.DEPLOY_ENV ||
      process.env.NEXT_PUBLIC_APP_ENV ||
      process.env.APP_ENV ||
      "production";
  }

  const normalized = raw.trim().toLowerCase();
  if (normalized === "staging" || normalized === "test" || normalized === "preview") {
    return "staging";
  }
  if (normalized === "production" || normalized === "prod" || normalized === "") {
    return "production";
  }

  throw new Error(
    `Unsupported deploy environment "${raw}". Expected "production" or "staging".`
  );
}

const ENV_DEFAULTS = {
  production: {
    workerName: "voxora-tts",
    d1Name: "voxora-tts-db",
    r2BucketName: "voxora-tts-audio",
    kvTitle: "TTS_CACHE",
  },
  staging: {
    workerName: "voxora-tts-staging",
    d1Name: "voxora-tts-db-staging",
    r2BucketName: "voxora-tts-audio-staging",
    kvTitle: "TTS_CACHE_STAGING",
  },
};

export function resolveCloudflareTarget(argv = process.argv.slice(2)) {
  const env = parseDeployEnv(argv);
  const defaults = ENV_DEFAULTS[env];

  const workerName = process.env.CF_WORKER_NAME?.trim() || defaults.workerName;
  const d1Name = process.env.CF_D1_DATABASE_NAME?.trim() || defaults.d1Name;
  const r2BucketName =
    process.env.CF_R2_BUCKET_NAME?.trim() || defaults.r2BucketName;
  const kvTitle = process.env.CF_KV_NAMESPACE_TITLE?.trim() || defaults.kvTitle;

  // Safety guard: prevent a staging deploy from accidentally mutating default production resources
  if (env === "staging" && process.env.CF_ALLOW_SHARED_PROD_RESOURCES !== "true") {
    const conflicts = [];
    if (workerName === ENV_DEFAULTS.production.workerName) {
      conflicts.push(`CF_WORKER_NAME="${workerName}"`);
    }
    if (d1Name === ENV_DEFAULTS.production.d1Name) {
      conflicts.push(`CF_D1_DATABASE_NAME="${d1Name}"`);
    }
    if (r2BucketName === ENV_DEFAULTS.production.r2BucketName) {
      conflicts.push(`CF_R2_BUCKET_NAME="${r2BucketName}"`);
    }
    if (conflicts.length > 0) {
      throw new Error(
        `Refusing to run STAGING deployment against default PRODUCTION Cloudflare resources (${conflicts.join(", ")}). ` +
          `Configure distinct resource names in the GitHub "staging" Environment (or leave them unset to use the isolated *-staging defaults).`
      );
    }
  }

  return {
    env,
    isStaging: env === "staging",
    isProduction: env === "production",
    workerName,
    d1Name,
    r2BucketName,
    kvTitle,
  };
}
