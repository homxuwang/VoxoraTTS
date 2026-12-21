-- =============================================================================
-- VoxoraTTS Cloudflare D1 Migration
-- Migration: 0010_checkout_events.sql
-- Purpose: Track pricing & dubbing page hesitation, drop-off points,
--          plan hovers, auth-gate friction, form abandonment, and dwell time.
-- =============================================================================

CREATE TABLE IF NOT EXISTS checkout_events (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL,
  page_path TEXT NOT NULL,
  event_type TEXT NOT NULL,
  target TEXT,
  dwell_ms INTEGER NOT NULL DEFAULT 0,
  scroll_depth INTEGER NOT NULL DEFAULT 0,
  is_authenticated INTEGER NOT NULL DEFAULT 0 CHECK (is_authenticated IN (0, 1)),
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  metadata_json TEXT NOT NULL DEFAULT '{}',
  client_ip_hash TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_checkout_events_created_at
  ON checkout_events (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_checkout_events_page_type
  ON checkout_events (page_path, event_type, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_checkout_events_session
  ON checkout_events (session_id, created_at ASC);
