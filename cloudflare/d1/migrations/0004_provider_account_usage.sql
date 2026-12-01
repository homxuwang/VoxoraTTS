-- =============================================================================
-- VoxoraTTS Cloudflare D1 Migration
-- Migration: 0004_provider_account_usage.sql
-- Purpose: Track per-account monthly character usage & failover cooldowns for
--          multi-account balanced traffic distribution across TTS providers.
-- =============================================================================

CREATE TABLE IF NOT EXISTS provider_account_usage (
  month_key TEXT NOT NULL,
  provider TEXT NOT NULL,
  bucket TEXT NOT NULL DEFAULT 'default',
  account_id TEXT NOT NULL,
  chars_used INTEGER NOT NULL DEFAULT 0 CHECK (chars_used >= 0),
  requests_count INTEGER NOT NULL DEFAULT 0 CHECK (requests_count >= 0),
  cooldown_until INTEGER NOT NULL DEFAULT 0,
  last_error TEXT,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  PRIMARY KEY (month_key, provider, bucket, account_id)
);

CREATE INDEX IF NOT EXISTS idx_provider_account_usage_month
  ON provider_account_usage (month_key, provider, bucket);
