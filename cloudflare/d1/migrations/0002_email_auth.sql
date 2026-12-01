-- Incremental migration for existing D1 databases created before email/password auth:
-- Note: Only run if `users` was already created without `password_hash`.
-- ALTER TABLE users ADD COLUMN password_hash TEXT;
CREATE INDEX IF NOT EXISTS idx_users_email ON users (email);
