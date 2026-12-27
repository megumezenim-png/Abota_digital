require('dotenv').config();
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
const { encrypt, hash: hashEmail } = require('../src/utils/crypto');

const USERS = [
  { full_name: 'Administrador ABOTA', username: 'admin', email: 'admin@abota.local', role: 'admin', plan: 'pro', sub: 'active', password: 'admin123' },
  { full_name: 'João Mendes', username: 'joao', plan: 'pro', sub: 'trial', password: 'membro123' },
  { full_name: 'Paulo Sousa', username: 'paulo', plan: 'pro', sub: 'trial', password: 'membro123' },
  { full_name: 'Maria Costa', username: 'maria', plan: 'free', sub: 'canceled', password: 'membro123' },
  { full_name: 'Carlos Lima', username: 'carlos', plan: 'free', sub: 'canceled', password: 'membro123' },
  { full_name: 'Ana Ferreira', username: 'ana', plan: 'free', sub: 'canceled', password: 'membro123' },
  { full_name: 'Luís Santos', username: 'luis', plan: 'free', sub: 'canceled', password: 'membro123' },
  { full_name: 'Pedro Rocha', username: 'pedro', plan: 'free', sub: 'canceled', password: 'membro123' },
  { full_name: 'Sara Pinto', username: 'sara', plan: 'free', sub: 'canceled', password: 'membro123' },
  { full_name: 'Fátima Nunes', username: 'fatima', plan: 'free', sub: 'canceled', password: 'membro123' },
  { full_name: 'Dário Martins', username: 'dario', plan: 'free', sub: 'canceled', password: 'membro123' },
  { full_name: 'Nuno Cardoso', username: 'nuno', plan: 'free', sub: 'canceled', password: 'membro123' },
  { full_name: 'Elsa Gomes', username: 'elsa', plan: 'free', sub: 'canceled', password: 'membro123' }
];

const PLAN_DEFS = [
  ['free', 'Grátis', 0, 1, 15, 0, ['1 grupo', 'Até 15 membros', 'Dashboard e gestão básica']],
  ['pro', 'Pro', 5000, 5, 100, 1, ['Até 5 grupos', 'Até 100 membros', 'Exportação CSV', 'Sorteio automático', 'Relatórios']],
  ['business', 'Empresarial', 15000, 999, 9999, 0, ['Grupos ilimitados', 'Membros ilimitados', 'Suporte prioritário', 'Todas as funcionalidades']]
];

(async () => {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST,
    port: +process.env.DB_PORT,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    allowPublicKeyRetrieval: true
  });

  await conn.query('SET FOREIGN_KEY_CHECKS = 0');
  for (const t of ['invoices', 'beneficiaries', 'payments', 'cycle_months', 'cycles', 'group_members', 'abota_groups', 'audit_logs', 'users']) {
    await conn.query(`TRUNCATE TABLE ${t}`);
  }
  await conn.query('SET FOREIGN_KEY_CHECKS = 1');

  const planIds = {};
  for (const [code, name, price, mg, mm, pop, features] of PLAN_DEFS) {
    await conn.query(
      `INSERT INTO plans (code, name, price, currency, max_groups, max_members, features, popular, sort_order)
       VALUES (?, ?, ?, 'FCFA', ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE name = VALUES(name), price = VALUES(price), features = VALUES(features)`,
      [code, name, price, mg, mm, JSON.stringify(features), pop, code === 'free' ? 1 : code === 'pro' ? 2 : 3]
    );
    const [p] = await conn.query('SELECT id FROM plans WHERE code = ?', [code]);
    planIds[code] = p[0].id;
  }

  const userIds = {};
  for (const u of USERS) {
    const hash = await bcrypt.hash(u.password, 10);
    const email = u.email || `${u.username}@abota.local`;
    const subEnds = u.sub === 'trial'
      ? new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10)
      : u.sub === 'active'
        ? new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10)
        : null;
    const [r] = await conn.query(
      `INSERT INTO users (full_name, username, email, email_hash, password_hash, role, plan_id, subscription_status, subscription_ends_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [u.full_name, u.username, encrypt(email), hashEmail(email), hash, u.role || 'member', planIds[u.plan], u.sub, subEnds]
    );
    userIds[u.username] = r.insertId;
  }

  const [g] = await conn.query(
    `INSERT INTO abota_groups (name, description, contribution_amount, beneficiaries_per_month,
       start_month, start_year, end_month, end_year, rules, status, created_by)
     VALUES ('Abota Comunidade', 'Grupo comunitário de poupança coletiva mensal',
       10000, 2, 1, 2026, 12, 2026, 'Contribuição mensal até dia 10. Beneficiários definidos por ordem acordada.',
       'active', ?)`,
    [userIds.admin]
  );
  const groupId = g.insertId;

  const memberIds = {};
  const memberList = [
    ['admin', 'admin', 'A001'],
    ['joao', 'participant', 'P001'],
    ['paulo', 'participant', 'P002'],
    ['maria', 'participant', 'P003'],
    ['carlos', 'participant', 'P004'],
    ['ana', 'participant', 'P005'],
    ['luis', 'participant', 'P006'],
    ['pedro', 'participant', 'P007'],
    ['sara', 'participant', 'P008'],
    ['fatima', 'participant', 'P009'],
    ['dario', 'participant', 'P010'],
    ['nuno', 'participant', 'P011'],
    ['elsa', 'participant', 'P012']
  ];
  for (const [username, role, num] of memberList) {
    const [r] = await conn.query(
      `INSERT INTO group_members (group_id, user_id, role_in_group, member_number, entry_date, rules_accepted_at)
       VALUES (?, ?, ?, ?, '2026-01-01', ?)`,
      [groupId, userIds[username], role, num, username === 'admin' ? new Date() : null]
    );
    memberIds[username] = r.insertId;
  }

  const [c] = await conn.query(
    `INSERT INTO cycles (group_id, name, start_month, start_year, end_month, end_year, total_months, status)
     VALUES (?, 'Abota Comunidade 2026', 1, 2026, 12, 2026, 12, 'open')`,
    [groupId]
  );
  const cycleId = c.insertId;

  const monthIds = {};
  for (let i = 1; i <= 12; i++) {
    const status = i <= 2 ? 'completed' : i === 3 ? 'in_progress' : 'upcoming';
    const [r] = await conn.query(
      'INSERT INTO cycle_months (cycle_id, month_number, year, month, status) VALUES (?, ?, 2026, ?, ?)',
      [cycleId, i, i, status]
    );
    monthIds[i] = r.insertId;
  }

  const benPlan = [
    [1, 'joao', 1, 'paid'], [1, 'paulo', 2, 'paid'],
    [2, 'maria', 1, 'paid'], [2, 'carlos', 2, 'paid'],
    [3, 'ana', 1, 'pending'], [3, 'luis', 2, 'pending']
  ];
  for (const [month, uname, pos, status] of benPlan) {
    await conn.query(
      `INSERT INTO beneficiaries (cycle_month_id, member_id, position, amount, status, paid_at, confirmed_by)
       VALUES (?, ?, ?, 60000, ?, ?, ?)`,
      [monthIds[month], memberIds[uname], pos, status, status === 'paid' ? '2026-01-31 12:00:00' : null, status === 'paid' ? userIds.admin : null]
    );
  }

  const members12 = ['joao', 'paulo', 'maria', 'carlos', 'ana', 'luis', 'pedro', 'sara', 'fatima', 'dario', 'nuno', 'elsa'];
  const payPlan = [];
  for (const uname of members12) payPlan.push([uname, 1, 'paid', 10000]);
  for (const uname of members12) payPlan.push([uname, 2, uname === 'luis' || uname === 'dario' ? 'pending' : 'paid', uname === 'luis' || uname === 'dario' ? 0 : 10000]);
  const month3 = {
    joao: 'paid', paulo: 'paid', maria: 'pending', carlos: 'paid', ana: 'pending', luis: 'partial',
    pedro: 'unregistered', sara: 'paid', fatima: 'paid', dario: 'pending', nuno: 'paid', elsa: 'pending'
  };
  for (const uname of members12) {
    const st = month3[uname];
    const paid = st === 'paid' ? 10000 : st === 'partial' ? 5000 : 0;
    payPlan.push([uname, 3, st, paid]);
  }
  for (const [uname, month, status, paid] of payPlan) {
    await conn.query(
      `INSERT INTO payments (group_member_id, cycle_month_id, amount_expected, amount_paid, status, recorded_by)
       VALUES (?, ?, 10000, ?, ?, ?)`,
      [memberIds[uname], monthIds[month], paid, status, userIds.admin]
    );
  }

  await conn.query(
    `INSERT INTO invoices (user_id, stripe_invoice_id, plan_name, amount, currency, status)
     VALUES (?, 'in_seed_1', 'Plano Pro', 5000, 'FCFA', 'paid'),
            (?, 'in_seed_2', 'Plano Pro', 5000, 'FCFA', 'paid')`,
    [userIds.admin, userIds.admin]
  );

  await conn.end();
  console.log('SEED_OK');
  console.log('  Login admin:  admin / admin123');
  console.log('  Login membro: joao  / membro123');
})().catch((e) => {
  console.error('ERR: ' + e.message);
  process.exit(1);
});
