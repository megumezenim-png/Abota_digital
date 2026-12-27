// Modelo de permissões granulares por ação
const pool = require('../config/db');

const PERMISSIONS = {
  GROUP_VIEW: 'group:view',
  GROUP_MANAGE: 'group:manage',
  MEMBERS_MANAGE: 'members:manage',
  CYCLES_MANAGE: 'cycles:manage',
  PAYMENTS_RECORD: 'payments:record',
  BENEFICIARIES_MANAGE: 'beneficiaries:manage',
  EXPORT: 'export'
};

// Conjunto de permissões por papel (global + grupo)
function permissionsFor(globalRole, groupRole) {
  if (globalRole === 'admin') return new Set(Object.values(PERMISSIONS));
  if (groupRole === 'admin') return new Set(Object.values(PERMISSIONS));
  if (groupRole === 'participant') return new Set([PERMISSIONS.GROUP_VIEW]);
  return new Set();
}

// Obtém o papel do utilizador num grupo (ou null)
async function getGroupRole(userId, groupId) {
  const [rows] = await pool.query(
    'SELECT role_in_group FROM group_members WHERE group_id = ? AND user_id = ? AND status = "active"',
    [groupId, userId]
  );
  return rows.length ? rows[0].role_in_group : null;
}

// Verifica se o utilizador tem uma permissão específica num grupo
async function hasGroupPermission(user, groupId, permission) {
  const role = await getGroupRole(user.id, groupId);
  if (!role) return false;
  return permissionsFor(user.role, role).has(permission);
}

module.exports = { PERMISSIONS, permissionsFor, getGroupRole, hasGroupPermission };