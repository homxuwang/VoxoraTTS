-- =============================================================================
-- VoxoraTTS Cloudflare D1 Migration
-- Migration: 0005_job_retention.sql
-- Purpose: Store explicit R2 retention expiration timestamp per TTS job
--          (Free users: 1 day under tts/free/, Paid users: 30 days under tts/pro/)
-- =============================================================================

ALTER TABLE tts_jobs ADD COLUMN expires_at TEXT;
