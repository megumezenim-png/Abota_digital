-- ============================================================
-- Migração Fase 2 — saída de membros + aceitação de regras
-- Executar no MySQL Workbench se a BD já existir.
-- ============================================================
USE abota_digital;

ALTER TABLE group_members
  ADD COLUMN exit_date DATE NULL AFTER status,
  ADD COLUMN exit_reason VARCHAR(255) NULL AFTER exit_date,
  ADD COLUMN rules_accepted_at TIMESTAMP NULL AFTER exit_reason;
