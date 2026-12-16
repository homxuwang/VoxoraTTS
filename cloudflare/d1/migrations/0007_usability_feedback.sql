-- =============================================================================
-- VoxoraTTS Cloudflare D1 Migration
-- Migration: 0007_usability_feedback.sql
-- Purpose: Store post-generation usability ratings and user feature requests
-- =============================================================================

CREATE TABLE IF NOT EXISTS usability_feedback (
  id TEXT PRIMARY KEY,
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  contact_email TEXT,
  rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
  worked_well INTEGER NOT NULL DEFAULT 1 CHECK (worked_well IN (0, 1)),
  needs_json TEXT NOT NULL DEFAULT '[]',
  comment TEXT,
  provider TEXT,
  voice_id TEXT,
  voice_name TEXT,
  char_count INTEGER NOT NULL DEFAULT 0,
  is_browser_local INTEGER NOT NULL DEFAULT 0 CHECK (is_browser_local IN (0, 1)),
  locale TEXT NOT NULL DEFAULT 'zh',
  page_path TEXT,
  client_ip_hash TEXT,
  user_agent TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_usability_feedback_created_at
  ON usability_feedback (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_usability_feedback_rating
  ON usability_feedback (rating, created_at DESC);
