-- ============================================================
-- Migração — Login social (Google / Apple)
-- ============================================================
USE abota_digital;

ALTER TABLE users
  ADD COLUMN oauth_provider ENUM('google','apple') NULL AFTER two_factor_enabled,
  ADD COLUMN oauth_subject VARCHAR(255) NULL AFTER oauth_provider,
  MODIFY COLUMN password_hash VARCHAR(255) NULL;

CREATE INDEX idx_users_oauth ON users(oauth_provider, oauth_subject);