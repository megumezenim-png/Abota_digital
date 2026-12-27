const pool = require('../config/db');
const { userHasAccessToGroup, MONTH_NAMES } = require('../utils/helpers');

// Resumo geral do grupo ativo (dashboard)
exports.getOverview = async (req, res, next) => {
  try {
    const groupId = req.params.groupId;

    const hasAccess = await userHasAccessToGroup(req.user.id, groupId);
    if (!hasAccess && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Não tem acesso a este grupo.' });
    }

    const [abota_groups] = await pool.query(
      `SELECT g.*,
              (SELECT COUNT(*) FROM group_members x WHERE x.group_id = g.id AND x.status = 'active') AS active_members
       FROM abota_groups g WHERE g.id = ?`,
      [groupId]
    );
    if (!abota_groups.length) {
      return res.status(404).json({ message: 'Grupo não encontrado.' });
    }
    const group = abota_groups[0];

    const [cycles] = await pool.query(
      `SELECT * FROM cycles WHERE group_id = ? AND status = 'open'
       ORDER BY id DESC LIMIT 1`,
      [groupId]
    );
    if (!cycles.length) {
      return res.status(404).json({ message: 'Sem ciclo ativo para este grupo.' });
    }
    const cycle = cycles[0];

    // Mês atual: o primeiro "in_progress" ou o próximo "upcoming"
    const [monthRows] = await pool.query(
      `SELECT * FROM cycle_months
       WHERE cycle_id = ?
         AND status IN ('in_progress', 'upcoming')
       ORDER BY (status = 'in_progress') DESC, month_number ASC
       LIMIT 1`,
      [cycle.id]
    );
    const currentMonth = monthRows[0] || null;

    // Estatísticas de pagamentos do mês atual
    let paymentStats = null;
    let beneficiaries = [];
    if (currentMonth) {
      const [[stats]] = await pool.query(
        `SELECT
           COUNT(*) AS total_members,
           SUM(CASE WHEN COALESCE(p.status, 'unregistered') = 'paid' THEN 1 ELSE 0 END) AS paid_count,
           SUM(CASE WHEN COALESCE(p.status, 'unregistered') = 'pending' THEN 1 ELSE 0 END) AS pending_count,
           SUM(CASE WHEN COALESCE(p.status, 'unregistered') = 'partial' THEN 1 ELSE 0 END) AS partial_count,
           COALESCE(SUM(p.amount_paid), 0) AS total_collected
         FROM group_members gm
         LEFT JOIN payments p ON p.group_member_id = gm.id AND p.cycle_month_id = ?
         WHERE gm.group_id = ? AND gm.status = 'active'`,
        [currentMonth.id, groupId]
      );
      paymentStats = stats;

      const [benRows] = await pool.query(
        `SELECT b.*, u.full_name, u.username
         FROM beneficiaries b
         JOIN group_members gm ON gm.id = b.member_id
         JOIN users u ON u.id = gm.user_id
         WHERE b.cycle_month_id = ?
         ORDER BY b.position ASC`,
        [currentMonth.id]
      );
      beneficiaries = benRows;
    }

    // Progresso do ciclo (meses concluídos / total)
    const [[progress]] = await pool.query(
      `SELECT
         SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) AS completed,
         COUNT(*) AS total
       FROM cycle_months WHERE cycle_id = ?`,
      [cycle.id]
    );

    // Membros em atraso (meses concluídos/em curso sem pagamento)
    const [overdue] = await pool.query(
      `SELECT gm.id AS group_member_id, u.full_name, u.username,
              COUNT(*) AS months_late,
              SUM(g.contribution_amount - COALESCE(p.amount_paid, 0)) AS owed
       FROM group_members gm
       JOIN users u ON u.id = gm.user_id
       JOIN abota_groups g ON g.id = gm.group_id
       JOIN cycle_months cm ON cm.cycle_id = ?
       LEFT JOIN payments p ON p.group_member_id = gm.id AND p.cycle_month_id = cm.id
       WHERE gm.group_id = ? AND gm.status = 'active'
         AND cm.status IN ('completed', 'in_progress')
         AND COALESCE(p.status, 'unregistered') <> 'paid'
       GROUP BY gm.id, u.full_name, u.username
       ORDER BY owed DESC`,
      [cycle.id, groupId]
    );

    // Coleções mensais (para o gráfico)
    const [monthly] = await pool.query(
      `SELECT cm.month, cm.year,
              COALESCE(SUM(p.amount_paid), 0) AS collected
       FROM cycle_months cm
       LEFT JOIN payments p ON p.cycle_month_id = cm.id
       WHERE cm.cycle_id = ?
       GROUP BY cm.id, cm.month, cm.year, cm.month_number
       ORDER BY cm.month_number ASC`,
      [cycle.id]
    );
    const activeMembers = Number(group.active_members || 0);
    const monthlySeries = monthly.map((m) => ({
      month: MONTH_NAMES[m.month - 1],
      coletado: Number(m.collected || 0),
      esperado: Number(group.contribution_amount) * activeMembers
    }));

    res.json({
      group,
      cycle,
      current_month: currentMonth
        ? { ...currentMonth, month_name: MONTH_NAMES[currentMonth.month - 1] }
        : null,
      payment_stats: paymentStats,
      beneficiaries,
      overdue,
      monthly: monthlySeries,
      progress: {
        completed: Number(progress.completed || 0),
        total: Number(progress.total || 0)
      }
    });
  } catch (err) {
    next(err);
  }
};
