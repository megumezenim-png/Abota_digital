const pool = require('../config/db');

// Cria um erro HTTP com código de estado
function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

// Verifica se o utilizador pertence (estado ativo) a um grupo
async function userHasAccessToGroup(userId, groupId) {
  const [rows] = await pool.query(
    'SELECT id FROM group_members WHERE group_id = ? AND user_id = ? AND status = "active"',
    [groupId, userId]
  );
  return rows.length > 0;
}

// Verifica se o utilizador é administrador de um grupo
async function isGroupAdmin(userId, groupId) {
  const [rows] = await pool.query(
    'SELECT role_in_group FROM group_members WHERE group_id = ? AND user_id = ? AND status = "active"',
    [groupId, userId]
  );
  return rows.length > 0 && rows[0].role_in_group === 'admin';
}

// Obtém o group_id a partir de um cycle_month_id
async function getGroupIdFromCycleMonth(cycleMonthId) {
  const [rows] = await pool.query(
    'SELECT c.group_id FROM cycle_months cm JOIN cycles c ON c.id = cm.cycle_id WHERE cm.id = ?',
    [cycleMonthId]
  );
  return rows.length ? rows[0].group_id : null;
}

// Obtém o group_id a partir de um group_member_id
async function getGroupIdFromGroupMember(groupMemberId) {
  const [rows] = await pool.query(
    'SELECT group_id FROM group_members WHERE id = ?',
    [groupMemberId]
  );
  return rows.length ? rows[0].group_id : null;
}

// Calcula o número de meses entre um início e um fim (inclusivo)
function monthsBetween(startMonth, startYear, endMonth, endYear) {
  return (endYear - startYear) * 12 + (endMonth - startMonth) + 1;
}

// Valida se há lugares suficientes (meses × beneficiários) para todos os membros
function validateCoverage(memberCount, monthCount, beneficiariesPerMonth) {
  const slots = monthCount * beneficiariesPerMonth;
  if (memberCount > slots) {
    return `O grupo tem ${memberCount} membros ativos, mas só ${slots} lugar(es) de beneficiário (${monthCount} meses × ${beneficiariesPerMonth} beneficiários/mês). Ajuste a duração ou o nº de beneficiários.`;
  }
  return null;
}

// Obtém o plano do utilizador (com detalhes)
async function getUserPlan(userId) {
  const [rows] = await pool.query(
    `SELECT p.*, u.subscription_status, u.subscription_ends_at
     FROM users u LEFT JOIN plans p ON p.id = u.plan_id
     WHERE u.id = ?`,
    [userId]
  );
  return rows[0] || null;
}

// Reverte o trial expirado para o plano grátis
async function expireTrialIfNeeded(userId) {
  const [rows] = await pool.query(
    'SELECT plan_id, subscription_status, subscription_ends_at FROM users WHERE id = ?',
    [userId]
  );
  if (!rows.length) return;
  const u = rows[0];
  if (u.subscription_status === 'trial') {
    const [free] = await pool.query("SELECT id FROM plans WHERE code = 'free'");
    await pool.query(
      "UPDATE users SET plan_id = ?, subscription_status = 'active', subscription_ends_at = NULL WHERE id = ?",
      [free.length ? free[0].id : null, userId]
    );
  }
}

// Nome do mês por extenso (1 = Janeiro)
const MONTH_NAMES = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
];

module.exports = {
  httpError,
  userHasAccessToGroup,
  isGroupAdmin,
  getGroupIdFromCycleMonth,
  getGroupIdFromGroupMember,
  monthsBetween,
  validateCoverage,
  getUserPlan,
  expireTrialIfNeeded,
  MONTH_NAMES
};
