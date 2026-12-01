-- =============================================================================
-- VoxoraTTS Cloudflare D1 Migration
-- Migration: 0006_github_auth_and_email_otp.sql
-- Purpose: Support GitHub OAuth login and 6-digit email verification codes (OTP)
-- =============================================================================

ALTER TABLE users ADD COLUMN github_id TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_github_id
  ON users (github_id)
  WHERE github_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS email_verifications (
  email TEXT PRIMARY KEY,
  code_hash TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  last_sent_at INTEGER NOT NULL
);
