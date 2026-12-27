-- ============================================================
-- Migração — Perfil profissional (foto de perfil)
-- ============================================================
USE abota_digital;

ALTER TABLE users ADD COLUMN avatar_data LONGTEXT NULL AFTER avatar_url;
