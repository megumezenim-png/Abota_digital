const pool = require('../config/db');
const {
  isGroupAdmin, getGroupIdFromCycleMonth, getGroupIdFromGroupMember
} = require('../utils/helpers');
const { hasGroupPermission, PERMISSIONS } = require('../utils/permissions');

// Lista os pagamentos de um mês (com estado de cada membro)
exports.listMonthPayments = async (req, res, next) => {
  try {
    const { cycleMonthId } = req.params;

    const [rows] = await pool.query(
      `SELECT gm.id AS group_member_id, u.full_name, u.username, gm.member_number,
              g.contribution_amount AS amount_expected,
              COALESCE(p.amount_paid, 0) AS amount_paid,
              COALESCE(p.status, 'unregistered') AS status,
              p.notes, p.recorded_at
       FROM cycle_months cm
       JOIN cycles c ON c.id = cm.cycle_id
       JOIN abota_groups g ON g.id = c.group_id
       JOIN group_members gm ON gm.group_id = g.id AND gm.status = 'active'
       JOIN users u ON u.id = gm.user_id
       LEFT JOIN payments p ON p.group_member_id = gm.id AND p.cycle_month_id = cm.id
       WHERE cm.id = ?
       ORDER BY gm.member_number ASC, u.full_name ASC`,
      [cycleMonthId]
    );
    res.json(rows);
  } catch (err) {
    next(err);
  }
};

// Regista/atualiza o pagamento de um membro (admin)
exports.recordPayment = async (req, res, next) => {
  try {
    const { group_member_id, cycle_month_id, status, amount_paid, notes } = req.body;

    if (!group_member_id || !cycle_month_id || !status) {
      return res.status(400).json({ message: 'Indique membro, mês e estado do pagamento.' });
    }
    if (!['paid', 'pending', 'partial', 'unregistered'].includes(status)) {
      return res.status(400).json({ message: 'Estado de pagamento inválido.' });
    }

    const groupId = await getGroupIdFromCycleMonth(cycle_month_id);
    if (!groupId) {
      return res.status(404).json({ message: 'Mês não encontrado.' });
    }
    if (!(await hasGroupPermission(req.user, groupId, PERMISSIONS.PAYMENTS_RECORD))) {
      return res.status(403).json({ message: 'Apenas o administrador pode registar pagamentos.' });
    }

    // Valor esperado da contribuição do grupo
    const [groupRows] = await pool.query(
      'SELECT contribution_amount FROM abota_groups WHERE id = ?',
      [groupId]
    );
    const amountExpected = groupRows[0].contribution_amount;

    let finalPaid = 0;
    if (status === 'paid') finalPaid = amountExpected;
    else if (status === 'partial') finalPaid = amount_paid ?? 0;

    await pool.query(
      `INSERT INTO payments (group_member_id, cycle_month_id, amount_expected, amount_paid, status, recorded_by, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         amount_expected = VALUES(amount_expected),
         amount_paid = VALUES(amount_paid),
         status = VALUES(status),
         recorded_by = VALUES(recorded_by),
         notes = VALUES(notes)`,
      [group_member_id, cycle_month_id, amountExpected, finalPaid, status, req.user.id, notes || null]
    );

    await pool.query(
      'INSERT INTO audit_logs (user_id, action, entity, entity_id, details) VALUES (?, ?, ?, ?, ?)',
      [req.user.id, 'record_payment', 'payments', group_member_id, JSON.stringify({ cycle_month_id, status })]
    );

    res.json({ message: 'Pagamento registado com sucesso.' });
  } catch (err) {
    next(err);
  }
};
