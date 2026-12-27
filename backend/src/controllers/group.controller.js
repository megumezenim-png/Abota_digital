const pool = require('../config/db');
const { httpError, monthsBetween, isGroupAdmin } = require('../utils/helpers');
const { hasGroupPermission, PERMISSIONS } = require('../utils/permissions');

// Lista os grupos a que o utilizador tem acesso
exports.listGroups = async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      `SELECT g.*, gm.role_in_group, gm.rules_accepted_at,
              (SELECT COUNT(*) FROM group_members x WHERE x.group_id = g.id AND x.status = 'active') AS active_members
       FROM abota_groups g
       JOIN group_members gm ON gm.group_id = g.id
       WHERE gm.user_id = ? AND gm.status = 'active'
       ORDER BY g.created_at DESC`,
      [req.user.id]
    );
    res.json(rows);
  } catch (err) {
    next(err);
  }
};

// Detalhe de um grupo
exports.getGroup = async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      `SELECT g.*,
              (SELECT COUNT(*) FROM group_members x WHERE x.group_id = g.id AND x.status = 'active') AS active_members
       FROM abota_groups g WHERE g.id = ?`,
      [req.params.id]
    );
    if (!rows.length) {
      return res.status(404).json({ message: 'Grupo não encontrado.' });
    }
    res.json(rows[0]);
  } catch (err) {
    next(err);
  }
};

// Cria um grupo e gera automaticamente o ciclo e os meses
exports.createGroup = async (req, res, next) => {
  const conn = await pool.getConnection();
  try {
    const {
      name, description, contribution_amount, beneficiaries_per_month,
      start_month, start_year, end_month, end_year, rules
    } = req.body;

    if (!name || !contribution_amount || !start_month || !start_year || !end_month || !end_year) {
      throw httpError(400, 'Preencha os campos obrigatórios do grupo.');
    }

    const totalMonths = monthsBetween(+start_month, +start_year, +end_month, +end_year);
    if (totalMonths <= 0) {
      throw httpError(400, 'O período (mês/ano de início e fim) é inválido.');
    }

    // Verifica o limite de grupos do plano do utilizador
    const [[planRow]] = await conn.query(
      'SELECT p.max_groups FROM users u LEFT JOIN plans p ON p.id = u.plan_id WHERE u.id = ?',
      [req.user.id]
    );
    const maxGroups = Number(planRow?.max_groups ?? 1);
    const [[countRow]] = await conn.query(
      `SELECT COUNT(*) AS n FROM abota_groups g
       JOIN group_members gm ON gm.group_id = g.id
       WHERE gm.user_id = ? AND gm.role_in_group = 'admin' AND g.status = 'active'`,
      [req.user.id]
    );
    if (Number(countRow.n) >= maxGroups) {
      throw httpError(403, `O seu plano permite no máximo ${maxGroups} grupo(s). Faça upgrade para criar mais.`);
    }

    await conn.beginTransaction();

    const [g] = await conn.query(
      `INSERT INTO abota_groups
        (name, description, contribution_amount, beneficiaries_per_month,
         start_month, start_year, end_month, end_year, rules, status, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?)`,
      [
        name, description || null, contribution_amount,
        beneficiaries_per_month || 1,
        +start_month, +start_year, +end_month, +end_year,
        rules || null, req.user.id
      ]
    );
    const groupId = g.insertId;

    // Criador entra como administrador do grupo
    await conn.query(
      `INSERT INTO group_members (group_id, user_id, role_in_group, member_number, entry_date)
       VALUES (?, ?, 'admin', 'A001', CURDATE())`,
      [groupId, req.user.id]
    );

    // Cria o ciclo do período
    const cycleName = `${name} ${start_year}`;
    const [c] = await conn.query(
      `INSERT INTO cycles (group_id, name, start_month, start_year, end_month, end_year, total_months, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'open')`,
      [groupId, cycleName, +start_month, +start_year, +end_month, +end_year, totalMonths]
    );
    const cycleId = c.insertId;

    // Gera os meses do ciclo
    for (let i = 0; i < totalMonths; i++) {
      const month = ((+start_month - 1 + i) % 12) + 1;
      const year = +start_year + Math.floor((+start_month - 1 + i) / 12);
      await conn.query(
        'INSERT INTO cycle_months (cycle_id, month_number, year, month) VALUES (?, ?, ?, ?)',
        [cycleId, i + 1, year, month]
      );
    }

    await conn.query(
      'INSERT INTO audit_logs (user_id, action, entity, entity_id, details) VALUES (?, ?, ?, ?, ?)',
      [req.user.id, 'create_group', 'abota_groups', groupId, JSON.stringify({ name })]
    );

    await conn.commit();

    res.status(201).json({ id: groupId, cycle_id: cycleId, total_months: totalMonths });
  } catch (err) {
    await conn.rollback();
    next(err);
  } finally {
    conn.release();
  }
};

// Atualiza um grupo
exports.updateGroup = async (req, res, next) => {
  try {
    const { name, description, contribution_amount, beneficiaries_per_month, rules } = req.body;

    const [rows] = await pool.query('SELECT * FROM abota_groups WHERE id = ?', [req.params.id]);
    if (!rows.length) {
      return res.status(404).json({ message: 'Grupo não encontrado.' });
    }

    if (!(await hasGroupPermission(req.user, req.params.id, PERMISSIONS.GROUP_MANAGE))) {
      return res.status(403).json({ message: 'Apenas o administrador do grupo pode editar.' });
    }

    const group = rows[0];
    await pool.query(
      `UPDATE abota_groups SET
        name = ?, description = ?, contribution_amount = ?,
        beneficiaries_per_month = ?, rules = ?
       WHERE id = ?`,
      [
        name ?? group.name,
        description ?? group.description,
        contribution_amount ?? group.contribution_amount,
        beneficiaries_per_month ?? group.beneficiaries_per_month,
        rules ?? group.rules,
        req.params.id
      ]
    );

    await pool.query(
      'INSERT INTO audit_logs (user_id, action, entity, entity_id) VALUES (?, ?, ?, ?)',
      [req.user.id, 'update_group', 'abota_groups', req.params.id]
    );

    res.json({ message: 'Grupo atualizado com sucesso.' });
  } catch (err) {
    next(err);
  }
};

// Altera o estado do grupo (active/closed/archived)
exports.setGroupStatus = async (req, res, next) => {
  try {
    const { status } = req.body;
    if (!['active', 'closed', 'archived'].includes(status)) {
      return res.status(400).json({ message: 'Estado inválido.' });
    }
    if (!(await hasGroupPermission(req.user, req.params.id, PERMISSIONS.GROUP_MANAGE))) {
      return res.status(403).json({ message: 'Apenas o administrador do grupo pode alterar o estado.' });
    }
    await pool.query('UPDATE abota_groups SET status = ? WHERE id = ?', [status, req.params.id]);
    await pool.query(
      'INSERT INTO audit_logs (user_id, action, entity, entity_id) VALUES (?, ?, ?, ?)',
      [req.user.id, 'set_group_status', 'abota_groups', req.params.id]
    );
    res.json({ message: 'Estado do grupo atualizado.' });
  } catch (err) {
    next(err);
  }
};

// O membro autenticado aceita as regras do grupo
exports.acceptRules = async (req, res, next) => {
  try {
    const groupId = req.params.groupId;
    const [rows] = await pool.query('SELECT id FROM abota_groups WHERE id = ?', [groupId]);
    if (!rows.length) {
      return res.status(404).json({ message: 'Grupo não encontrado.' });
    }

    const [m] = await pool.query(
      "UPDATE group_members SET rules_accepted_at = NOW() WHERE group_id = ? AND user_id = ? AND status = 'active'",
      [groupId, req.user.id]
    );
    if (!m.affectedRows) {
      return res.status(403).json({ message: 'Não é membro ativo deste grupo.' });
    }

    await pool.query(
      'INSERT INTO audit_logs (user_id, action, entity, entity_id) VALUES (?, ?, ?, ?)',
      [req.user.id, 'accept_rules', 'abota_groups', groupId]
    );

    res.json({ message: 'Regras aceites com sucesso.' });
  } catch (err) {
    next(err);
  }
};

// Exporta os membros do grupo em CSV (compatível com Excel)
exports.exportMembers = async (req, res, next) => {
  try {
    const groupId = req.params.groupId;
    if (!(await hasGroupPermission(req.user, groupId, PERMISSIONS.EXPORT))) {
      return res.status(403).json({ message: 'Apenas o administrador pode exportar.' });
    }

    // A exportação só está disponível nos planos pagos
    const [[planRow]] = await pool.query(
      'SELECT p.code FROM users u LEFT JOIN plans p ON p.id = u.plan_id WHERE u.id = ?',
      [req.user.id]
    );
    if (planRow?.code === 'free') {
      return res.status(403).json({ message: 'A exportação CSV está disponível apenas nos planos Pro e Empresarial.' });
    }

    const [members] = await pool.query(
      `SELECT u.full_name, u.username, gm.member_number, gm.role_in_group, gm.status,
              COALESCE((SELECT SUM(p.amount_paid) FROM payments p
                JOIN cycle_months cm ON cm.id = p.cycle_month_id
                JOIN cycles c ON c.id = cm.cycle_id
                WHERE c.group_id = gm.group_id AND p.group_member_id = gm.id), 0) AS total_paid,
              COALESCE((SELECT SUM(b.amount) FROM beneficiaries b
                JOIN cycle_months cm ON cm.id = b.cycle_month_id
                JOIN cycles c ON c.id = cm.cycle_id
                WHERE c.group_id = gm.group_id AND b.member_id = gm.id AND b.status = 'paid'), 0) AS total_received
       FROM group_members gm
       JOIN users u ON u.id = gm.user_id
       WHERE gm.group_id = ?
       ORDER BY gm.member_number, u.full_name`,
      [groupId]
    );

    const header = ['Nome', 'Utilizador', 'Nº', 'Função', 'Estado', 'Total contribuído', 'Total recebido', 'Saldo'];
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const lines = members.map((m) => {
      const paid = Number(m.total_paid || 0);
      const received = Number(m.total_received || 0);
      return [
        m.full_name,
        m.username,
        m.member_number || '',
        m.role_in_group === 'admin' ? 'Administrador' : 'Participante',
        m.status === 'active' ? 'Ativo' : 'Inativo',
        paid.toFixed(2),
        received.toFixed(2),
        (paid - received).toFixed(2)
      ].map(esc).join(',');
    });

    const csv = '\uFEFF' + [header.map(esc).join(','), ...lines].join('\n');

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="abota-membros.csv"');
    res.send(csv);
  } catch (err) {
    next(err);
  }
};
