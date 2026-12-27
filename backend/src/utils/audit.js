const pool = require('../config/db');

// Regista um evento de auditoria/segurança (falha silenciosa para não afetar o fluxo)
async function logAudit(userId, action, entity, entityId) {
  try {
    await pool.query(
      'INSERT INTO audit_logs (user_id, action, entity, entity_id) VALUES (?, ?, ?, ?)',
      [userId, action, entity, entityId]
    );
  } catch (e) {
    console.error('audit log error:', e.message);
  }
}

module.exports = { logAudit };
