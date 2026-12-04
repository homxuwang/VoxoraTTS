import { getSessionProfile } from "@/lib/auth/session";
import type { Profile } from "@/types/database";

/**
 * Parses comma-, semicolon-, or whitespace-separated admin email addresses
 * from the `ADMIN_EMAILS` environment variable.
 *
 * Fail-closed by default: when unset or empty, no user has admin access.
 */
export function getAdminEmails(): string[] {
  const raw = process.env.ADMIN_EMAILS?.trim();
  if (!raw) return [];

  return raw
    .split(/[,;\s]+/)
    .map((entry) => entry.trim().toLowerCase())
    .filter((entry) => entry.length > 0 && entry.includes("@"));
}

export function isAdminConfigured(): boolean {
  return getAdminEmails().length > 0;
}

export function isAdminEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  const normalized = email.trim().toLowerCase();
  if (!normalized) return false;
  return getAdminEmails().includes(normalized);
}

export function isAdminProfile(profile: Profile | null | undefined): boolean {
  if (!profile?.email) return false;
  return isAdminEmail(profile.email);
}

export interface AdminSessionResult {
  profile: Profile | null;
  isAdmin: boolean;
  configured: boolean;
}

export async function getAdminSession(): Promise<AdminSessionResult> {
  const configured = isAdminConfigured();
  const profile = await getSessionProfile();
  const isAdmin = Boolean(profile && isAdminProfile(profile));
  return { profile, isAdmin, configured };
}
