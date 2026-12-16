-- =============================================================================
-- VoxoraTTS Cloudflare D1 Migration
-- Migration: 0008_client_error_logs.sql
-- Purpose: Store browser / client-side runtime errors, TTS synthesis failures,
--          and React error boundary crashes for Admin Console inspection
-- =============================================================================

CREATE TABLE IF NOT EXISTS client_error_logs (
  id TEXT PRIMARY KEY,
  fingerprint TEXT NOT NULL,
  source TEXT NOT NULL,
  severity TEXT NOT NULL DEFAULT 'error' CHECK (severity IN ('warning', 'error', 'fatal')),
  message TEXT NOT NULL,
  stack TEXT,
  page_url TEXT,
  page_path TEXT,
  component TEXT,
  voice_id TEXT,
  provider TEXT,
  locale TEXT,
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  user_email TEXT,
  user_agent TEXT,
  viewport TEXT,
  client_ip_hash TEXT,
  metadata_json TEXT NOT NULL DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved', 'ignored')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_client_error_logs_created_at
  ON client_error_logs (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_client_error_logs_status
  ON client_error_logs (status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_client_error_logs_source
  ON client_error_logs (source, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_client_error_logs_fingerprint
  ON client_error_logs (fingerprint, created_at DESC);
