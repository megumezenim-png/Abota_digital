-- ============================================================
-- Migração — Planos de assinatura
-- ============================================================
USE abota_digital;

CREATE TABLE IF NOT EXISTS plans (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(30) NOT NULL UNIQUE,
  name VARCHAR(60) NOT NULL,
  price DECIMAL(10,2) NOT NULL DEFAULT 0,
  currency VARCHAR(10) NOT NULL DEFAULT 'R$',
  max_groups INT NOT NULL DEFAULT 1,
  max_members INT NOT NULL DEFAULT 15,
  features JSON NULL,
  popular TINYINT(1) NOT NULL DEFAULT 0,
  sort_order INT NOT NULL DEFAULT 0
);

INSERT IGNORE INTO plans (code, name, price, currency, max_groups, max_members, features, popular, sort_order) VALUES
('free', 'Grátis', 0, 'R$', 1, 15, JSON_ARRAY('1 grupo', 'Até 15 membros', 'Dashboard e gestão básica'), 0, 1),
('pro', 'Pro', 19.90, 'R$', 5, 100, JSON_ARRAY('Até 5 grupos', 'Até 100 membros', 'Exportação CSV', 'Sorteio automático', 'Relatórios'), 1, 2),
('business', 'Empresarial', 49.90, 'R$', 999, 9999, JSON_ARRAY('Grupos ilimitados', 'Membros ilimitados', 'Suporte prioritário', 'Todas as funcionalidades'), 0, 3);

ALTER TABLE users ADD COLUMN plan_id INT UNSIGNED NULL;
ALTER TABLE users ADD COLUMN subscription_status ENUM('trial','active','canceled') NULL DEFAULT 'trial';
ALTER TABLE users ADD COLUMN subscription_ends_at DATE NULL;

UPDATE users SET plan_id = (SELECT id FROM plans WHERE code = 'free') WHERE plan_id IS NULL;
