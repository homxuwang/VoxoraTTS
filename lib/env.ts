export type AppEnvironment = "production" | "staging" | "development";

/**
 * Resolves the active deployment environment (`production`, `staging`, or `development`).
 *
 * Priority:
 * 1. `NEXT_PUBLIC_APP_ENV` (available in both Edge Workers SSR and browser bundles)
 * 2. `APP_ENV` / `DEPLOY_ENV` (server-side override)
 * 3. `NODE_ENV === "production"` -> `"production"`, otherwise `"development"`
 */
export function getAppEnvironment(): AppEnvironment {
  const raw = (
    process.env.NEXT_PUBLIC_APP_ENV ||
    process.env.APP_ENV ||
    process.env.DEPLOY_ENV ||
    ""
  )
    .trim()
    .toLowerCase();

  if (raw === "staging" || raw === "test" || raw === "preview") {
    return "staging";
  }
  if (raw === "production" || raw === "prod") {
    return "production";
  }
  if (raw === "development" || raw === "dev" || raw === "local") {
    return "development";
  }

  return process.env.NODE_ENV === "production" ? "production" : "development";
}

export function isProductionEnv(): boolean {
  return getAppEnvironment() === "production";
}

export function isStagingEnv(): boolean {
  return getAppEnvironment() === "staging";
}

export function isDevelopmentEnv(): boolean {
  return getAppEnvironment() === "development";
}

/**
 * Search engines & AI crawlers should ONLY index the canonical production site.
 * Staging / test environments are strictly marked `noindex, nofollow`.
 */
export function shouldAllowIndexing(): boolean {
  return !isStagingEnv();
}

export function getProductionSiteUrl(): string {
  const configured = process.env.NEXT_PUBLIC_PROD_URL?.trim();
  if (configured && /^https?:\/\//i.test(configured)) {
    return configured.replace(/\/+$/, "");
  }
  return "https://voxoratts.com";
}
