-- =============================================================================
-- VoxoraTTS Cloudflare D1 (SQLite) Schema
-- Migration: 0001_initial_schema.sql
-- Apply locally:  npx wrangler d1 migrations apply voxora-tts-db --local
-- Apply remote:   npx wrangler d1 migrations apply voxora-tts-db --remote
-- =============================================================================

PRAGMA foreign_keys = ON;

-- -----------------------------------------------------------------------------
-- 1. Users / Profiles Table (Email/Password + Google OAuth + 100 Trial Credits)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  google_sub TEXT UNIQUE,
  email TEXT UNIQUE,
  password_hash TEXT,
  full_name TEXT,
  avatar_url TEXT,
  credits_balance INTEGER NOT NULL DEFAULT 100 CHECK (credits_balance >= 0),
  tier TEXT NOT NULL DEFAULT 'free' CHECK (tier IN ('free', 'pro')),
  stripe_customer_id TEXT UNIQUE,
  stripe_subscription_id TEXT UNIQUE,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_users_stripe_customer
  ON users (stripe_customer_id);

-- -----------------------------------------------------------------------------
-- 2. TTS Jobs Table (tracks both anonymous free and authenticated pro jobs)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS tts_jobs (
  id TEXT PRIMARY KEY,
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  provider TEXT NOT NULL CHECK (provider IN ('google', 'mimo', 'breeze')),
  voice_id TEXT NOT NULL,
  voice_name TEXT,
  text_preview TEXT,
  text_hash TEXT NOT NULL,
  char_count INTEGER NOT NULL CHECK (char_count > 0),
  credits_charged INTEGER NOT NULL DEFAULT 0 CHECK (credits_charged >= 0),
  audio_url TEXT,
  cache_hit INTEGER NOT NULL DEFAULT 0 CHECK (cache_hit IN (0, 1)),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'failed')),
  error_message TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_tts_jobs_user_created
  ON tts_jobs (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_tts_jobs_text_hash
  ON tts_jobs (text_hash);

-- -----------------------------------------------------------------------------
-- 3. Credit Transactions Ledger (atomic idempotent audit log)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS credit_transactions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  amount INTEGER NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('signup_bonus', 'purchase', 'usage', 'refund')),
  reference_id TEXT,
  metadata TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_credit_transactions_user_created
  ON credit_transactions (user_id, created_at DESC);

-- Guarantees idempotency for Stripe webhooks, signup bonuses, usage & refunds
CREATE UNIQUE INDEX IF NOT EXISTS idx_credit_transactions_idempotent_ref
  ON credit_transactions (type, reference_id)
  WHERE reference_id IS NOT NULL;
