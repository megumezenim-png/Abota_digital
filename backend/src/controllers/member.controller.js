const pool = require('../config/db');
const { httpError, isGroupAdmin, userHasAccessToGroup } = require('../utils/helpers');
const { hasGroupPermission, PERMISSIONS } = require('../utils/permissions');
const { decrypt } = require('../utils/crypto');

// Lista os membros de um grupo
exports.listMembers = async (req, res, next) => {
  try {
    const groupId = req.params.groupId;
    if (!(await hasGroupPermission(req.user, groupId, PERMISSIONS.GROUP_VIEW))) {
      return res.status(403).json({ message: 'Não tem acesso a este grupo.' });
    }

    const [rows] = await pool.query(
      `SELECT gm.id AS group_member_id, gm.role_in_group, gm.member_number,
              gm.entry_date, gm.status,
              u.id AS user_id, u.full_name, u.username, u.email, u.avatar_url
       FROM group_members gm
       JOIN users u ON u.id = gm.user_id
       WHERE gm.group_id = ?
       ORDER BY gm.role_in_group = 'admin' DESC, gm.member_number ASC, u.full_name ASC`,
      [groupId]
    );
    const list = rows.map((r) => ({ ...r, email: r.email ? decrypt(r.email) : null }));
    res.json(list);
  } catch (err) {
    next(err);
  }
};

// Adiciona um utilizador existente como membro do grupo (admin)
exports.addMember = async (req, res, next) => {
  try {
    const groupId = req.params.groupId;
    if (!(await hasGroupPermission(req.user, groupId, PERMISSIONS.MEMBERS_MANAGE))) {
      return res.status(403).json({ message: 'Apenas o administrador pode adicionar membros.' });
    }

    const { user_id, member_number, role_in_group, entry_date } = req.body;
    if (!user_id) {
      return res.status(400).json({ message: 'Indique o utilizador a adicionar.' });
    }

    // Verifica o limite de membros do plano
    const [[planRow]] = await pool.query(
      'SELECT p.max_members FROM users u LEFT JOIN plans p ON p.id = u.plan_id WHERE u.id = ?',
      [req.user.id]
    );
    const maxMembers = Number(planRow?.max_members ?? 15);
    const [[countRow]] = await pool.query(
      "SELECT COUNT(*) AS n FROM group_members WHERE group_id = ? AND status = 'active'",
      [groupId]
    );
    if (Number(countRow.n) >= maxMembers) {
      return res.status(403).json({ message: `O seu plano permite no máximo ${maxMembers} membros por grupo. Faça upgrade para adicionar mais.` });
    }

    const [existing] = await pool.query(
      'SELECT id FROM group_members WHERE group_id = ? AND user_id = ?',
      [groupId, user_id]
    );
    if (existing.length) {
      return res.status(409).json({ message: 'Este utilizador já é membro do grupo.' });
    }

    const [result] = await pool.query(
      `INSERT INTO group_members (group_id, user_id, role_in_group, member_number, entry_date)
       VALUES (?, ?, ?, ?, ?)`,
      [groupId, user_id, role_in_group === 'admin' ? 'admin' : 'participant', member_number || null, entry_date || null]
    );

    await pool.query(
      'INSERT INTO audit_logs (user_id, action, entity, entity_id) VALUES (?, ?, ?, ?)',
      [req.user.id, 'add_member', 'group_members', result.insertId]
    );

    res.status(201).json({ id: result.insertId, message: 'Membro adicionado.' });
  } catch (err) {
    next(err);
  }
};

// Atualiza dados de um membro (admin)
exports.updateMember = async (req, res, next) => {
  try {
    const [rows] = await pool.query('SELECT * FROM group_members WHERE id = ?', [req.params.id]);
    if (!rows.length) {
      return res.status(404).json({ message: 'Membro não encontrado.' });
    }
    const member = rows[0];

    if (!(await hasGroupPermission(req.user, member.group_id, PERMISSIONS.MEMBERS_MANAGE))) {
      return res.status(403).json({ message: 'Apenas o administrador pode editar membros.' });
    }

    const { member_number, role_in_group, status } = req.body;
    await pool.query(
      `UPDATE group_members SET member_number = ?, role_in_group = ?, status = ? WHERE id = ?`,
      [
        member_number ?? member.member_number,
        role_in_group ?? member.role_in_group,
        status ?? member.status,
        req.params.id
      ]
    );

    await pool.query(
      'INSERT INTO audit_logs (user_id, action, entity, entity_id) VALUES (?, ?, ?, ?)',
      [req.user.id, 'update_member', 'group_members', req.params.id]
    );

    res.json({ message: 'Membro atualizado.' });
  } catch (err) {
    next(err);
  }
};

// Desativa um membro (não apaga o histórico)
exports.removeMember = async (req, res, next) => {
  try {
    const [rows] = await pool.query('SELECT * FROM group_members WHERE id = ?', [req.params.id]);
    if (!rows.length) {
      return res.status(404).json({ message: 'Membro não encontrado.' });
    }
    const member = rows[0];

    if (!(await hasGroupPermission(req.user, member.group_id, PERMISSIONS.MEMBERS_MANAGE))) {
      return res.status(403).json({ message: 'Apenas o administrador pode remover membros.' });
    }

    const { exit_reason } = req.body;
    await pool.query(
      "UPDATE group_members SET status = 'inactive', exit_date = CURDATE(), exit_reason = ? WHERE id = ?",
      [exit_reason || null, req.params.id]
    );
    await pool.query(
      'INSERT INTO audit_logs (user_id, action, entity, entity_id) VALUES (?, ?, ?, ?)',
      [req.user.id, 'remove_member', 'group_members', req.params.id]
    );

    res.json({ message: 'Membro desativado (histórico preservado).' });
  } catch (err) {
    next(err);
  }
};

// Resumo de acerto de um membro (contribuído vs recebido)
exports.getMemberSummary = async (req, res, next) => {
  try {
    const [rows] = await pool.query('SELECT * FROM group_members WHERE id = ?', [req.params.id]);
    if (!rows.length) {
      return res.status(404).json({ message: 'Membro não encontrado.' });
    }
    const member = rows[0];

    if (!(await hasGroupPermission(req.user, member.group_id, PERMISSIONS.MEMBERS_MANAGE))) {
      return res.status(403).json({ message: 'Apenas o administrador pode consultar o acerto.' });
    }

    const [[paid]] = await pool.query(
      `SELECT COALESCE(SUM(p.amount_paid), 0) AS total
       FROM payments p
       JOIN cycle_months cm ON cm.id = p.cycle_month_id
       JOIN cycles c ON c.id = cm.cycle_id
       WHERE c.group_id = ? AND p.group_member_id = ?`,
      [member.group_id, member.id]
    );

    const [[received]] = await pool.query(
      `SELECT COALESCE(SUM(b.amount), 0) AS total
       FROM beneficiaries b
       JOIN cycle_months cm ON cm.id = b.cycle_month_id
       JOIN cycles c ON c.id = cm.cycle_id
       WHERE c.group_id = ? AND b.member_id = ? AND b.status = 'paid'`,
      [member.group_id, member.id]
    );

    const totalPaid = Number(paid.total);
    const totalReceived = Number(received.total);

    res.json({
      member_id: member.id,
      total_paid: totalPaid,
      total_received: totalReceived,
      settlement: totalPaid - totalReceived
    });
  } catch (err) {
    next(err);
  }
};
