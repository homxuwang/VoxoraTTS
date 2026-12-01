-- =============================================================================
-- VoxoraTTS Cloudflare D1 Migration
-- Migration: 0003_opensource_provider.sql
-- Purpose: Allow 'opensource' provider in tts_jobs (Kokoro / CosyVoice / Edge-TTS)
-- =============================================================================

PRAGMA foreign_keys = OFF;

CREATE TABLE IF NOT EXISTS tts_jobs_new (
  id TEXT PRIMARY KEY,
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  provider TEXT NOT NULL CHECK (provider IN ('google', 'opensource', 'mimo', 'breeze')),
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

INSERT INTO tts_jobs_new (
  id, user_id, provider, voice_id, voice_name, text_preview, text_hash,
  char_count, credits_charged, audio_url, cache_hit, status, error_message, created_at
)
SELECT
  id, user_id, provider, voice_id, voice_name, text_preview, text_hash,
  char_count, credits_charged, audio_url, cache_hit, status, error_message, created_at
FROM tts_jobs;

DROP TABLE tts_jobs;
ALTER TABLE tts_jobs_new RENAME TO tts_jobs;

CREATE INDEX IF NOT EXISTS idx_tts_jobs_user_created
  ON tts_jobs (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_tts_jobs_text_hash
  ON tts_jobs (text_hash);

PRAGMA foreign_keys = ON;
