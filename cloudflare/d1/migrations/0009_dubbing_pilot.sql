-- =============================================================================
-- VoxoraTTS Cloudflare D1 Migration
-- Migration: 0009_dubbing_pilot.sql
-- Purpose: Two-week paid pilot for cross-border e-commerce short-video dubbing
--          (Chinese script -> EN / JA / KO voice-over packs, human-reviewed).
--          Tracks leads, paid orders, generation cost, human minutes and repurchase.
-- =============================================================================

CREATE TABLE IF NOT EXISTS dubbing_orders (
  id TEXT PRIMARY KEY,
  -- Customer
  shop_name TEXT NOT NULL,
  contact_name TEXT,
  contact_channel TEXT NOT NULL DEFAULT 'wechat'
    CHECK (contact_channel IN ('wechat', 'email', 'phone', 'other')),
  contact_value TEXT NOT NULL,
  shop_url TEXT,
  platform TEXT,
  product_category TEXT,
  -- Brief
  target_languages_json TEXT NOT NULL DEFAULT '["en","ja","ko"]',
  source_script TEXT NOT NULL DEFAULT '',
  customer_notes TEXT,
  -- Funnel
  status TEXT NOT NULL DEFAULT 'lead'
    CHECK (status IN ('lead', 'contacted', 'sample_sent', 'paid', 'in_production', 'delivered', 'lost')),
  lost_reason TEXT,
  price_cny REAL NOT NULL DEFAULT 99,
  paid_at TEXT,
  delivered_at TEXT,
  -- Unit economics
  generation_cost_cny REAL NOT NULL DEFAULT 0,
  generation_cost_override_cny REAL,
  generation_chars INTEGER NOT NULL DEFAULT 0,
  generation_count INTEGER NOT NULL DEFAULT 0,
  human_minutes INTEGER NOT NULL DEFAULT 0,
  -- Retention
  parent_order_id TEXT REFERENCES dubbing_orders(id) ON DELETE SET NULL,
  repurchased INTEGER NOT NULL DEFAULT 0 CHECK (repurchased IN (0, 1)),
  satisfaction INTEGER CHECK (satisfaction IS NULL OR (satisfaction >= 1 AND satisfaction <= 5)),
  admin_notes TEXT,
  -- Attribution
  source TEXT NOT NULL DEFAULT 'landing',
  utm_source TEXT,
  client_ip_hash TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_dubbing_orders_created_at
  ON dubbing_orders (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_dubbing_orders_status
  ON dubbing_orders (status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_dubbing_orders_parent
  ON dubbing_orders (parent_order_id);

CREATE TABLE IF NOT EXISTS dubbing_tracks (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES dubbing_orders(id) ON DELETE CASCADE,
  language TEXT NOT NULL CHECK (language IN ('en', 'ja', 'ko')),
  translated_text TEXT NOT NULL DEFAULT '',
  voice_id TEXT,
  provider TEXT,
  speaking_rate REAL NOT NULL DEFAULT 1.0,
  audio_url TEXT,
  r2_key TEXT,
  -- Every (re)generation is billed by the upstream provider, so cost is cumulative.
  char_count INTEGER NOT NULL DEFAULT 0,
  generation_count INTEGER NOT NULL DEFAULT 0,
  cost_cny REAL NOT NULL DEFAULT 0,
  translation_ok INTEGER NOT NULL DEFAULT 0 CHECK (translation_ok IN (0, 1)),
  pronunciation_ok INTEGER NOT NULL DEFAULT 0 CHECK (pronunciation_ok IN (0, 1)),
  reviewer_note TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  UNIQUE (order_id, language)
);

CREATE INDEX IF NOT EXISTS idx_dubbing_tracks_order
  ON dubbing_tracks (order_id);
