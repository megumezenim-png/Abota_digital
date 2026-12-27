-- ============================================================
-- Migração — Stripe (pagamentos reais)
-- ============================================================
USE abota_digital;

ALTER TABLE plans ADD COLUMN stripe_price_id VARCHAR(100) NULL;
ALTER TABLE users ADD COLUMN stripe_customer_id VARCHAR(100) NULL;
ALTER TABLE users ADD COLUMN stripe_subscription_id VARCHAR(100) NULL;
