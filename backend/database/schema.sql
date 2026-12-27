-- ============================================================
-- ABOTA DIGITAL - Esquema da base de dados (MySQL)
-- Executar este ficheiro no MySQL Workbench para criar a BD.
-- ============================================================

CREATE DATABASE IF NOT EXISTS abota_digital
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE abota_digital;

-- ------------------------------------------------------------
-- Utilizadores (contas de autenticação)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  full_name VARCHAR(120) NOT NULL,
  username VARCHAR(60) NOT NULL UNIQUE,
  email VARCHAR(150) NOT NULL UNIQUE,
  phone VARCHAR(30) NULL,
  password_hash VARCHAR(255) NOT NULL,
  avatar_url VARCHAR(255) NULL,
  role ENUM('admin', 'member') NOT NULL DEFAULT 'member',
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- ------------------------------------------------------------
-- Grupos (abotas)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS abota_groups (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  description TEXT NULL,
  contribution_amount DECIMAL(12,2) NOT NULL,
  beneficiaries_per_month INT UNSIGNED NOT NULL DEFAULT 1,
  start_month TINYINT UNSIGNED NOT NULL,
  start_year SMALLINT UNSIGNED NOT NULL,
  end_month TINYINT UNSIGNED NOT NULL,
  end_year SMALLINT UNSIGNED NOT NULL,
  rules TEXT NULL,
  status ENUM('active', 'closed', 'archived') NOT NULL DEFAULT 'active',
  created_by INT UNSIGNED NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_groups_creator FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- ------------------------------------------------------------
-- Membros de um grupo (participantes + administrador do grupo)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS group_members (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  group_id INT UNSIGNED NOT NULL,
  user_id INT UNSIGNED NOT NULL,
  role_in_group ENUM('admin', 'participant') NOT NULL DEFAULT 'participant',
  member_number VARCHAR(20) NULL,
  entry_date DATE NULL,
  status ENUM('active', 'inactive') NOT NULL DEFAULT 'active',
  exit_date DATE NULL,
  exit_reason VARCHAR(255) NULL,
  rules_accepted_at TIMESTAMP NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_group_user (group_id, user_id),
  CONSTRAINT fk_gm_group FOREIGN KEY (group_id) REFERENCES abota_groups(id) ON DELETE CASCADE,
  CONSTRAINT fk_gm_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ------------------------------------------------------------
-- Ciclos (período anual, ex.: "Abota 2026")
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS cycles (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  group_id INT UNSIGNED NOT NULL,
  name VARCHAR(120) NOT NULL,
  start_month TINYINT UNSIGNED NOT NULL,
  start_year SMALLINT UNSIGNED NOT NULL,
  end_month TINYINT UNSIGNED NOT NULL,
  end_year SMALLINT UNSIGNED NOT NULL,
  total_months INT UNSIGNED NOT NULL,
  status ENUM('open', 'closed', 'archived') NOT NULL DEFAULT 'open',
  closed_at TIMESTAMP NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_cycles_group FOREIGN KEY (group_id) REFERENCES abota_groups(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ------------------------------------------------------------
-- Meses de um ciclo
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS cycle_months (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  cycle_id INT UNSIGNED NOT NULL,
  month_number INT UNSIGNED NOT NULL,
  year SMALLINT UNSIGNED NOT NULL,
  month TINYINT UNSIGNED NOT NULL,
  status ENUM('upcoming', 'in_progress', 'completed') NOT NULL DEFAULT 'upcoming',
  closed_at TIMESTAMP NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_cycle_month (cycle_id, month_number),
  CONSTRAINT fk_cm_cycle FOREIGN KEY (cycle_id) REFERENCES cycles(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ------------------------------------------------------------
-- Beneficiários de cada mês
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS beneficiaries (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  cycle_month_id INT UNSIGNED NOT NULL,
  member_id INT UNSIGNED NOT NULL,
  position TINYINT UNSIGNED NOT NULL,
  amount DECIMAL(12,2) NOT NULL,
  status ENUM('pending', 'paid') NOT NULL DEFAULT 'pending',
  paid_at TIMESTAMP NULL,
  confirmed_by INT UNSIGNED NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_ben_month FOREIGN KEY (cycle_month_id) REFERENCES cycle_months(id) ON DELETE CASCADE,
  CONSTRAINT fk_ben_member FOREIGN KEY (member_id) REFERENCES group_members(id) ON DELETE CASCADE,
  CONSTRAINT fk_ben_confirmer FOREIGN KEY (confirmed_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- ------------------------------------------------------------
-- Pagamentos (contribuições mensais)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS payments (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  group_member_id INT UNSIGNED NOT NULL,
  cycle_month_id INT UNSIGNED NOT NULL,
  amount_expected DECIMAL(12,2) NOT NULL,
  amount_paid DECIMAL(12,2) NOT NULL DEFAULT 0,
  status ENUM('unregistered', 'pending', 'partial', 'paid') NOT NULL DEFAULT 'unregistered',
  recorded_by INT UNSIGNED NULL,
  notes VARCHAR(255) NULL,
  recorded_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_member_month (group_member_id, cycle_month_id),
  CONSTRAINT fk_pay_member FOREIGN KEY (group_member_id) REFERENCES group_members(id) ON DELETE CASCADE,
  CONSTRAINT fk_pay_month FOREIGN KEY (cycle_month_id) REFERENCES cycle_months(id) ON DELETE CASCADE,
  CONSTRAINT fk_pay_recorder FOREIGN KEY (recorded_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- ------------------------------------------------------------
-- Registo de auditoria
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS audit_logs (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NULL,
  action VARCHAR(100) NOT NULL,
  entity VARCHAR(60) NULL,
  entity_id INT UNSIGNED NULL,
  details JSON NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_audit_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- ------------------------------------------------------------
-- Índices adicionais
-- ------------------------------------------------------------
CREATE INDEX idx_groups_status ON abota_groups(status);
CREATE INDEX idx_group_members_group ON group_members(group_id);
CREATE INDEX idx_cycles_group ON cycles(group_id);
CREATE INDEX idx_cycle_months_cycle ON cycle_months(cycle_id);
CREATE INDEX idx_beneficiaries_month ON beneficiaries(cycle_month_id);
CREATE INDEX idx_payments_member ON payments(group_member_id);
CREATE INDEX idx_payments_month ON payments(cycle_month_id);
