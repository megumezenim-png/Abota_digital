const pool = require('../config/db');
const {
  isGroupAdmin, userHasAccessToGroup, MONTH_NAMES, httpError, validateCoverage
} = require('../utils/helpers');
const { hasGroupPermission, PERMISSIONS } = require('../utils/permissions');

// Lista os ciclos de um grupo
exports.listCycles = async (req, res, next) => {
  try {
    const groupId = req.params.groupId;
    const hasAccess = await userHasAccessToGroup(req.user.id, groupId);
    if (!hasAccess && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Não tem acesso a este grupo.' });
    }
    const [rows] = await pool.query(
      'SELECT * FROM cycles WHERE group_id = ? ORDER BY start_year DESC, start_month DESC',
      [groupId]
    );
    res.json(rows);
  } catch (err) {
    next(err);
  }
};

// Detalhe de um ciclo com os seus meses e beneficiários
exports.getCycle = async (req, res, next) => {
  try {
    const [cycles] = await pool.query('SELECT * FROM cycles WHERE id = ?', [req.params.id]);
    if (!cycles.length) {
      return res.status(404).json({ message: 'Ciclo não encontrado.' });
    }
    const cycle = cycles[0];

    const [months] = await pool.query(
      `SELECT cm.*,
              (SELECT COUNT(*) FROM beneficiaries b WHERE b.cycle_month_id = cm.id) AS beneficiaries_count
       FROM cycle_months cm
       WHERE cm.cycle_id = ?
       ORDER BY cm.month_number ASC`,
      [cycle.id]
    );

    const monthsWithNames = months.map((m) => ({ ...m, month_name: MONTH_NAMES[m.month - 1] }));

    res.json({ cycle, months: monthsWithNames });
  } catch (err) {
    next(err);
  }
};

// Encerra/arquiva um ciclo
exports.setCycleStatus = async (req, res, next) => {
  try {
    const { status } = req.body;
    if (!['open', 'closed', 'archived'].includes(status)) {
      return res.status(400).json({ message: 'Estado inválido.' });
    }
    const [rows] = await pool.query('SELECT * FROM cycles WHERE id = ?', [req.params.id]);
    if (!rows.length) {
      return res.status(404).json({ message: 'Ciclo não encontrado.' });
    }
    const cycle = rows[0];

    if (!(await hasGroupPermission(req.user, cycle.group_id, PERMISSIONS.CYCLES_MANAGE))) {
      return res.status(403).json({ message: 'Apenas o administrador pode encerrar o ciclo.' });
    }

    // Ao encerrar/arquivar, valida se existem itens pendentes
    if (status === 'closed' || status === 'archived') {
      const [[counts]] = await pool.query(
        `SELECT
           (SELECT COUNT(*) FROM payments p
            JOIN cycle_months cm2 ON cm2.id = p.cycle_month_id
            WHERE cm2.cycle_id = ? AND p.status IN ('pending', 'partial')) AS pending_payments,
           (SELECT COUNT(*) FROM beneficiaries b
            JOIN cycle_months cm3 ON cm3.id = b.cycle_month_id
            WHERE cm3.cycle_id = ? AND b.status = 'pending') AS pending_beneficiaries`,
        [req.params.id, req.params.id]
      );
      const pendingPayments = Number(counts?.pending_payments || 0);
      const pendingBeneficiaries = Number(counts?.pending_beneficiaries || 0);
      if ((pendingPayments > 0 || pendingBeneficiaries > 0) && req.body.force !== true) {
        return res.status(409).json({
          message: 'Existem itens pendentes neste ciclo.',
          pending_payments: pendingPayments,
          pending_beneficiaries: pendingBeneficiaries
        });
      }
    }

    await pool.query(
      'UPDATE cycles SET status = ?, closed_at = ? WHERE id = ?',
      [status, status === 'open' ? null : new Date(), req.params.id]
    );
    await pool.query(
      'INSERT INTO audit_logs (user_id, action, entity, entity_id) VALUES (?, ?, ?, ?)',
      [req.user.id, 'set_cycle_status', 'cycles', req.params.id]
    );
    res.json({ message: 'Estado do ciclo atualizado.' });
  } catch (err) {
    next(err);
  }
};

// Beneficiários de um mês
exports.listMonthBeneficiaries = async (req, res, next) => {
  try {
    const { cycleMonthId } = req.params;
    const [rows] = await pool.query(
      `SELECT b.*, gm.member_number, u.full_name, u.username
       FROM beneficiaries b
       JOIN group_members gm ON gm.id = b.member_id
       JOIN users u ON u.id = gm.user_id
       WHERE b.cycle_month_id = ?
       ORDER BY b.position ASC`,
      [cycleMonthId]
    );
    res.json(rows);
  } catch (err) {
    next(err);
  }
};

// Define os beneficiários de um mês (admin)
exports.assignBeneficiaries = async (req, res, next) => {
  const conn = await pool.getConnection();
  try {
    const { cycleMonthId } = req.params;
    const { member_ids } = req.body;

    if (!Array.isArray(member_ids) || !member_ids.length) {
      throw httpError(400, 'Indique pelo menos um beneficiário.');
    }

    const [monthRows] = await conn.query(
      `SELECT cm.*, c.group_id, g.beneficiaries_per_month, g.contribution_amount
       FROM cycle_months cm
       JOIN cycles c ON c.id = cm.cycle_id
       JOIN abota_groups g ON g.id = c.group_id
       WHERE cm.id = ?`,
      [cycleMonthId]
    );
    if (!monthRows.length) {
      throw httpError(404, 'Mês não encontrado.');
    }
    const month = monthRows[0];

    if (!(await hasGroupPermission(req.user, month.group_id, PERMISSIONS.BENEFICIARIES_MANAGE))) {
      throw httpError(403, 'Apenas o administrador pode definir beneficiários.');
    }

    if (member_ids.length !== Number(month.beneficiaries_per_month)) {
      throw httpError(400, `Este grupo requer ${month.beneficiaries_per_month} beneficiário(s) por mês.`);
    }

    const [countRows] = await conn.query(
      "SELECT COUNT(*) AS n FROM group_members WHERE group_id = ? AND status = 'active'",
      [month.group_id]
    );
    const totalMembers = Number(countRows[0].n) || member_ids.length;
    const totalCollected = Number(month.contribution_amount) * totalMembers;
    const amountPerBeneficiary = totalCollected / member_ids.length;

    await conn.beginTransaction();

    await conn.query('DELETE FROM beneficiaries WHERE cycle_month_id = ?', [cycleMonthId]);

    for (let i = 0; i < member_ids.length; i++) {
      await conn.query(
        `INSERT INTO beneficiaries (cycle_month_id, member_id, position, amount, status)
         VALUES (?, ?, ?, ?, 'pending')`,
        [cycleMonthId, member_ids[i], i + 1, amountPerBeneficiary]
      );
    }

    await conn.query(
      'INSERT INTO audit_logs (user_id, action, entity, entity_id) VALUES (?, ?, ?, ?)',
      [req.user.id, 'assign_beneficiaries', 'cycle_months', cycleMonthId]
    );

    await conn.commit();
    res.status(201).json({ message: 'Beneficiários definidos com sucesso.' });
  } catch (err) {
    await conn.rollback();
    next(err);
  } finally {
    conn.release();
  }
};

// Confirma o recebimento de um beneficiário (admin)
exports.confirmBeneficiary = async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      `SELECT b.*, c.group_id
       FROM beneficiaries b
       JOIN cycle_months cm ON cm.id = b.cycle_month_id
       JOIN cycles c ON c.id = cm.cycle_id
       WHERE b.id = ?`,
      [req.params.id]
    );
    if (!rows.length) {
      return res.status(404).json({ message: 'Beneficiário não encontrado.' });
    }
    const ben = rows[0];

    if (!(await hasGroupPermission(req.user, ben.group_id, PERMISSIONS.BENEFICIARIES_MANAGE))) {
      return res.status(403).json({ message: 'Apenas o administrador pode confirmar recebimentos.' });
    }

    await pool.query(
      "UPDATE beneficiaries SET status = 'paid', paid_at = NOW(), confirmed_by = ? WHERE id = ?",
      [req.user.id, req.params.id]
    );
    await pool.query(
      'INSERT INTO audit_logs (user_id, action, entity, entity_id) VALUES (?, ?, ?, ?)',
      [req.user.id, 'confirm_beneficiary', 'beneficiaries', req.params.id]
    );
    res.json({ message: 'Recebimento confirmado.' });
  } catch (err) {
    next(err);
  }
};

// Gera uma ordem de beneficiários por sorteio e aplica-a a todo o ciclo (admin)
exports.autoAssign = async (req, res, next) => {
  const conn = await pool.getConnection();
  try {
    const [cycleRows] = await conn.query('SELECT * FROM cycles WHERE id = ?', [req.params.id]);
    if (!cycleRows.length) {
      throw httpError(404, 'Ciclo não encontrado.');
    }
    const cycle = cycleRows[0];

    if (!(await hasGroupPermission(req.user, cycle.group_id, PERMISSIONS.BENEFICIARIES_MANAGE))) {
      throw httpError(403, 'Apenas o administrador pode gerar a ordem.');
    }

    const [groupRows] = await conn.query(
      'SELECT beneficiaries_per_month, contribution_amount FROM abota_groups WHERE id = ?',
      [cycle.group_id]
    );
    const group = groupRows[0];
    const perMonth = Number(group.beneficiaries_per_month);

    const [memberRows] = await conn.query(
      "SELECT id FROM group_members WHERE group_id = ? AND status = 'active' ORDER BY id",
      [cycle.group_id]
    );
    if (!memberRows.length) {
      throw httpError(400, 'Não há membros ativos no grupo.');
    }

    const [monthRows] = await conn.query(
      'SELECT id FROM cycle_months WHERE cycle_id = ? ORDER BY month_number ASC',
      [cycle.id]
    );

    const coverageError = validateCoverage(memberRows.length, monthRows.length, perMonth);
    if (coverageError) throw httpError(400, coverageError);

    // Sorteio (Fisher-Yates)
    const shuffled = [...memberRows];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }

    const totalCollected = Number(group.contribution_amount) * memberRows.length;
    const amountPerBeneficiary = totalCollected / perMonth;
    const totalSlots = monthRows.length * perMonth;
    const assignments = shuffled.slice(0, totalSlots);

    await conn.beginTransaction();

    // Limpa beneficiários existentes de todos os meses do ciclo
    for (const m of monthRows) {
      await conn.query('DELETE FROM beneficiaries WHERE cycle_month_id = ?', [m.id]);
    }

    let idx = 0;
    for (const m of monthRows) {
      for (let pos = 1; pos <= perMonth; pos++) {
        if (idx < assignments.length) {
          await conn.query(
            "INSERT INTO beneficiaries (cycle_month_id, member_id, position, amount, status) VALUES (?, ?, ?, ?, 'pending')",
            [m.id, assignments[idx].id, pos, amountPerBeneficiary]
          );
          idx++;
        }
      }
    }

    await conn.query(
      'INSERT INTO audit_logs (user_id, action, entity, entity_id) VALUES (?, ?, ?, ?)',
      [req.user.id, 'auto_assign_beneficiaries', 'cycles', cycle.id]
    );

    await conn.commit();
    res.status(201).json({ message: 'Ordem de beneficiários gerada e aplicada com sucesso.' });
  } catch (err) {
    await conn.rollback();
    next(err);
  } finally {
    conn.release();
  }
};

