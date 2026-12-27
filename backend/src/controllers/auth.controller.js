const pool = require('../config/db');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const { expireTrialIfNeeded } = require('../utils/helpers');
const { encrypt, decrypt, hash } = require('../utils/crypto');
const { cleanText, validateRegistration } = require('../utils/validate');
const { logAudit } = require('../utils/audit');
const { generateSecret, verifyTOTP } = require('../utils/totp');
const { verifyGoogleIdToken, verifyAppleIdToken } = require('../utils/oauth');

const MAX_FAILED_ATTEMPTS = 5;
const LOCK_MINUTES = 15;

function buildToken(user) {
  return jwt.sign(
    {
      id: user.id,
      username: user.username,
      email: user.email ? decrypt(user.email) : null,
      full_name: user.full_name,
      role: user.role
    },
    process.env.JWT_SECRET,
    { expiresIn: process.env.ACCESS_TOKEN_EXPIRES_IN || '15m' }
  );
}

function sanitize(user) {
  return {
    id: user.id,
    full_name: user.full_name,
    username: user.username,
    email: user.email ? decrypt(user.email) : null,
    phone: user.phone ? decrypt(user.phone) : null,
    avatar_url: user.avatar_url,
    avatar_data: user.avatar_data || null,
    role: user.role,
    plan_id: user.plan_id,
    subscription_status: user.subscription_status
  };
}

// Gera e guarda um refresh token (rotação de sessões)
async function issueRefreshToken(userId) {
  const raw = crypto.randomBytes(48).toString('hex');
  const tokenHash = crypto.createHash('sha256').update(raw).digest('hex');
  const days = Number(process.env.REFRESH_TOKEN_DAYS) || 7;
  const expiresAt = new Date(Date.now() + days * 86400000);
  await pool.query('INSERT INTO refresh_tokens (user_id, token_hash, expires_at) VALUES (?, ?, ?)', [userId, tokenHash, expiresAt]);
  return raw;
}

// Valida a robustez da palavra-passe (letras + número + caracter especial)
function validatePassword(password) {
  if (!password || password.length < 8) return 'A palavra-passe deve ter pelo menos 8 caracteres.';
  if (!/[A-Za-z]/.test(password)) return 'A palavra-passe deve conter pelo menos uma letra.';
  if (!/[0-9]/.test(password)) return 'A palavra-passe deve conter pelo menos um número.';
  if (!/[^A-Za-z0-9]/.test(password)) return 'A palavra-passe deve conter pelo menos um caracter especial.';
  return null;
}

// Registar um novo utilizador
exports.register = async (req, res, next) => {
  try {
    const { full_name, username, email, phone, password } = req.body;

    if (!full_name || !username || !email || !password) {
      return res.status(400).json({ message: 'Preencha nome, utilizador, email e palavra-passe.' });
    }

    const validationError = validateRegistration({ full_name, username, email, phone });
    if (validationError) {
      return res.status(400).json({ message: validationError });
    }

    const passwordError = validatePassword(password);
    if (passwordError) {
      return res.status(400).json({ message: passwordError });
    }

    const cleanUsername = cleanText(username, 30);
    const cleanEmail = cleanText(email, 120).toLowerCase();
    const cleanName = cleanText(full_name, 100);
    const emailHash = hash(cleanEmail);

    const [exists] = await pool.query(
      'SELECT id FROM users WHERE username = ? OR email_hash = ?',
      [cleanUsername, emailHash]
    );
    if (exists.length) {
      return res.status(409).json({ message: 'Nome de utilizador ou email já registado.' });
    }

    const password_hash = await bcrypt.hash(password, 12);
    // Segurança: o papel de admin NUNCA vem do cliente
    const userRole = 'member';

    const [result] = await pool.query(
      `INSERT INTO users (full_name, username, email, email_hash, phone, password_hash, role)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [cleanName, cleanUsername, encrypt(cleanEmail), emailHash, phone ? encrypt(phone) : null, password_hash, userRole]
    );

    const user = {
      id: result.insertId,
      full_name: cleanName,
      username: cleanUsername,
      email: cleanEmail,
      phone: phone || null,
      role: userRole
    };

    const [free] = await pool.query("SELECT id, name, code, price, currency FROM plans WHERE code = 'free'");
    if (free.length) {
      await pool.query(
        "UPDATE users SET plan_id = ?, subscription_status = 'active', subscription_ends_at = NULL WHERE id = ?",
        [free[0].id, result.insertId]
      );
      user.plan_id = free[0].id;
      user.subscription_status = 'active';
      user.plan_name = free[0].name;
      user.plan_code = free[0].code;
      user.price = free[0].price;
      user.currency = free[0].currency;
    }

    await logAudit(result.insertId, 'register', 'users', result.insertId);
    const refreshToken = await issueRefreshToken(result.insertId);
    res.status(201).json({ token: buildToken(user), refresh_token: refreshToken, user: sanitize(user) });
  } catch (err) {
    next(err);
  }
};

// Iniciar sessão
exports.login = async (req, res, next) => {
  try {
    const { identifier, password } = req.body;

    if (!identifier || !password) {
      return res.status(400).json({ message: 'Indique utilizador/email e palavra-passe.' });
    }

    const cleanIdentifier = cleanText(identifier, 120);
    const identifierHash = hash(cleanIdentifier);

    const [rows] = await pool.query(
      'SELECT * FROM users WHERE (username = ? OR email_hash = ?) AND is_active = 1',
      [cleanIdentifier, identifierHash]
    );
    if (!rows.length) {
      return res.status(401).json({ message: 'Credenciais inválidas.' });
    }

    const user = rows[0];

    // Conta temporariamente bloqueada?
    if (user.locked_until && new Date() < new Date(user.locked_until)) {
      return res.status(423).json({ message: 'Conta temporariamente bloqueada. Tente mais tarde.' });
    }

    const ok = await bcrypt.compare(password, user.password_hash);
    if (!ok) {
      const attempts = (Number(user.failed_login_attempts) || 0) + 1;
      if (attempts >= MAX_FAILED_ATTEMPTS) {
        await pool.query(
          'UPDATE users SET failed_login_attempts = 0, locked_until = DATE_ADD(NOW(), INTERVAL ? MINUTE) WHERE id = ?',
          [LOCK_MINUTES, user.id]
        );
        await logAudit(user.id, 'account_locked', 'users', user.id);
      } else {
        await pool.query('UPDATE users SET failed_login_attempts = ? WHERE id = ?', [attempts, user.id]);
      }
      await logAudit(user.id, 'login_failed', 'users', user.id);
      return res.status(401).json({ message: 'Credenciais inválidas.' });
    }

    // Login com sucesso: limpa o contador de falhas
    await pool.query('UPDATE users SET failed_login_attempts = 0, locked_until = NULL WHERE id = ?', [user.id]);

    if (user.two_factor_enabled) {
      const twoFactorToken = jwt.sign({ id: user.id, two_factor: true }, process.env.JWT_SECRET, { expiresIn: '2m' });
      return res.json({ two_factor_required: true, two_factor_token: twoFactorToken });
    }

    await logAudit(user.id, 'login', 'users', user.id);
    const refreshToken = await issueRefreshToken(user.id);
    res.json({ token: buildToken(user), refresh_token: refreshToken, user: sanitize(user) });
  } catch (err) {
    next(err);
  }
};

// Dados do utilizador autenticado
exports.me = async (req, res, next) => {
  try {
    await expireTrialIfNeeded(req.user.id);

    const [rows] = await pool.query(
      `SELECT u.id, u.full_name, u.username, u.email, u.phone, u.avatar_url, u.avatar_data,
              u.role, u.is_active, u.two_factor_enabled, u.created_at, u.plan_id, u.subscription_status, u.subscription_ends_at,
              p.name AS plan_name, p.code AS plan_code, p.max_groups, p.max_members, p.price, p.currency, p.features
       FROM users u
       LEFT JOIN plans p ON p.id = u.plan_id
       WHERE u.id = ?`,
      [req.user.id]
    );
    if (!rows.length) {
      return res.status(404).json({ message: 'Utilizador não encontrado.' });
    }
    const user = rows[0];
    if (user.email) user.email = decrypt(user.email);
    if (user.phone) user.phone = decrypt(user.phone);
    res.json({ user });
  } catch (err) {
    next(err);
  }
};

// Atualiza os dados do perfil do utilizador autenticado
exports.updateProfile = async (req, res, next) => {
  try {
    const { full_name, username, email, phone, avatar_data } = req.body;
    const userId = req.user.id;

    const [rows] = await pool.query('SELECT * FROM users WHERE id = ?', [userId]);
    if (!rows.length) {
      return res.status(404).json({ message: 'Utilizador não encontrado.' });
    }
    const current = rows[0];

    const cleanUsername = username ? cleanText(username, 30) : null;
    const cleanEmail = email ? cleanText(email, 120).toLowerCase() : null;
    const emailHash = cleanEmail ? hash(cleanEmail) : null;

    if (cleanUsername && cleanUsername !== current.username) {
      const [dup] = await pool.query('SELECT id FROM users WHERE username = ? AND id != ?', [cleanUsername, userId]);
      if (dup.length) return res.status(409).json({ message: 'Nome de utilizador já em uso.' });
    }
    if (cleanEmail && emailHash !== current.email_hash) {
      const [dup] = await pool.query('SELECT id FROM users WHERE email_hash = ? AND id != ?', [emailHash, userId]);
      if (dup.length) return res.status(409).json({ message: 'Email já em uso.' });
    }

    await pool.query(
      'UPDATE users SET full_name = ?, username = ?, email = ?, email_hash = ?, phone = ?, avatar_data = ? WHERE id = ?',
      [
        full_name ? cleanText(full_name, 100) : current.full_name,
        cleanUsername ?? current.username,
        cleanEmail ? encrypt(cleanEmail) : current.email,
        cleanEmail ? emailHash : current.email_hash,
        phone !== undefined ? (phone ? encrypt(phone) : null) : current.phone,
        avatar_data ?? current.avatar_data,
        userId
      ]
    );

    const [updated] = await pool.query(
      'SELECT id, full_name, username, email, phone, avatar_url, avatar_data, role, is_active, created_at FROM users WHERE id = ?',
      [userId]
    );
    const user = updated[0];
    if (user.email) user.email = decrypt(user.email);
    if (user.phone) user.phone = decrypt(user.phone);
    res.json({ user });
  } catch (err) {
    next(err);
  }
};

// Lista utilizadores ativos (para seleção ao adicionar membros)
exports.listUsers = async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      'SELECT id, full_name, username, email FROM users WHERE is_active = 1 ORDER BY full_name'
    );
    const list = rows.map((u) => ({ ...u, email: u.email ? decrypt(u.email) : null }));
    res.json(list);
  } catch (err) {
    next(err);
  }
};

// Renova o token de acesso usando um refresh token (rotação de sessão)
exports.refresh = async (req, res, next) => {
  try {
    const { refresh_token } = req.body;
    if (!refresh_token) return res.status(400).json({ message: 'Refresh token em falta.' });

    const tokenHash = crypto.createHash('sha256').update(String(refresh_token)).digest('hex');
    const [rows] = await pool.query('SELECT * FROM refresh_tokens WHERE token_hash = ? AND revoked_at IS NULL', [tokenHash]);
    if (!rows.length) return res.status(401).json({ message: 'Sessão inválida.' });

    const rt = rows[0];
    if (new Date(rt.expires_at).getTime() <= Date.now()) {
      await pool.query('UPDATE refresh_tokens SET revoked_at = NOW() WHERE id = ?', [rt.id]);
      return res.status(401).json({ message: 'Sessão expirada. Inicie sessão novamente.' });
    }

    await pool.query('UPDATE refresh_tokens SET revoked_at = NOW() WHERE id = ?', [rt.id]);

    const [users] = await pool.query('SELECT * FROM users WHERE id = ? AND is_active = 1', [rt.user_id]);
    if (!users.length) return res.status(401).json({ message: 'Utilizador inativo.' });

    const user = users[0];
    const newRefreshToken = await issueRefreshToken(user.id);
    res.json({ token: buildToken(user), refresh_token: newRefreshToken, user: sanitize(user) });
  } catch (err) {
    next(err);
  }
};

// Termina a sessão atual (revoga o refresh token)
exports.logout = async (req, res, next) => {
  try {
    const { refresh_token } = req.body;
    if (refresh_token) {
      const tokenHash = crypto.createHash('sha256').update(String(refresh_token)).digest('hex');
      await pool.query('UPDATE refresh_tokens SET revoked_at = NOW() WHERE token_hash = ? AND revoked_at IS NULL', [tokenHash]);
    }
    res.json({ message: 'Sessão terminada.' });
  } catch (err) {
    next(err);
  }
};

// Termina todas as sessões do utilizador (revoga todos os refresh tokens)
exports.logoutAll = async (req, res, next) => {
  try {
    await pool.query('UPDATE refresh_tokens SET revoked_at = NOW() WHERE user_id = ? AND revoked_at IS NULL', [req.user.id]);
    res.json({ message: 'Todas as sessões foram terminadas.' });
  } catch (err) {
    next(err);
  }
};

// Configura o 2FA (gera um segredo + URL otpauth)
exports.setup2FA = async (req, res, next) => {
  try {
    const [rows] = await pool.query('SELECT id, email, two_factor_secret FROM users WHERE id = ?', [req.user.id]);
    if (!rows.length) return res.status(404).json({ message: 'Utilizador não encontrado.' });
    const user = rows[0];
    const secret = user.two_factor_secret || generateSecret();
    if (!user.two_factor_secret) {
      await pool.query('UPDATE users SET two_factor_secret = ? WHERE id = ?', [secret, req.user.id]);
    }
    const email = user.email ? decrypt(user.email) : String(user.id);
    const label = encodeURIComponent('ABOTA Digital:' + email);
    const uri = 'otpauth://totp/' + label + '?secret=' + secret + '&issuer=' + encodeURIComponent('ABOTA Digital');
    res.json({ secret, otpauth_url: uri });
  } catch (err) {
    next(err);
  }
};

// Ativa o 2FA após verificar um código TOTP
exports.enable2FA = async (req, res, next) => {
  try {
    const { code } = req.body;
    const [rows] = await pool.query('SELECT two_factor_secret FROM users WHERE id = ?', [req.user.id]);
    if (!rows.length || !rows[0].two_factor_secret) {
      return res.status(400).json({ message: 'Configure o 2FA primeiro.' });
    }
    if (!verifyTOTP(rows[0].two_factor_secret, code)) {
      return res.status(400).json({ message: 'Código inválido.' });
    }
    await pool.query('UPDATE users SET two_factor_enabled = 1 WHERE id = ?', [req.user.id]);
    res.json({ message: '2FA ativado.' });
  } catch (err) {
    next(err);
  }
};

// Desativa o 2FA
exports.disable2FA = async (req, res, next) => {
  try {
    await pool.query('UPDATE users SET two_factor_enabled = 0, two_factor_secret = NULL WHERE id = ?', [req.user.id]);
    res.json({ message: '2FA desativado.' });
  } catch (err) {
    next(err);
  }
};

// Segundo passo do login: valida o código TOTP e emite os tokens
exports.login2FA = async (req, res, next) => {
  try {
    const { two_factor_token, code } = req.body;
    if (!two_factor_token || !code) return res.status(400).json({ message: 'Token e código necessários.' });

    let payload;
    try {
      payload = jwt.verify(two_factor_token, process.env.JWT_SECRET);
    } catch (e) {
      return res.status(401).json({ message: 'Sessão de 2FA expirada. Inicie sessão novamente.' });
    }
    if (!payload.two_factor) return res.status(401).json({ message: 'Token inválido.' });

    const [rows] = await pool.query('SELECT * FROM users WHERE id = ? AND is_active = 1', [payload.id]);
    if (!rows.length) return res.status(401).json({ message: 'Utilizador não encontrado.' });
    const user = rows[0];

    if (!verifyTOTP(user.two_factor_secret, code)) {
      await logAudit(user.id, 'login_2fa_failed', 'users', user.id);
      return res.status(401).json({ message: 'Código inválido.' });
    }

    await pool.query('UPDATE users SET failed_login_attempts = 0, locked_until = NULL WHERE id = ?', [user.id]);
    await logAudit(user.id, 'login', 'users', user.id);
    const refreshToken = await issueRefreshToken(user.id);
    res.json({ token: buildToken(user), refresh_token: refreshToken, user: sanitize(user) });
  } catch (err) {
    next(err);
  }
};


// ============================================================
// Login social (Google / Apple) — OAuth
// ============================================================

// Encontra ou cria o utilizador a partir de um perfil OAuth verificado
async function findOrCreateOAuthUser(provider, profile) {
  const subject = String(profile.sub || '').slice(0, 255);
  const email = profile.email ? cleanText(profile.email, 120).toLowerCase() : null;
  const name = profile.name ? cleanText(profile.name, 100) : null;

  // 1) Já existe ligação OAuth?
  let [rows] = await pool.query(
    'SELECT * FROM users WHERE oauth_provider = ? AND oauth_subject = ? AND is_active = 1',
    [provider, subject]
  );
  if (rows.length) return rows[0];

  // 2) Já existe conta com o mesmo email? Liga o OAuth a essa conta
  if (email) {
    const emailHash = hash(email);
    [rows] = await pool.query('SELECT * FROM users WHERE email_hash = ? AND is_active = 1', [emailHash]);
    if (rows.length) {
      await pool.query('UPDATE users SET oauth_provider = ?, oauth_subject = ? WHERE id = ?', [provider, subject, rows[0].id]);
      return rows[0];
    }
  }

  // 3) Cria uma conta nova
  const base = (email ? email.split('@')[0] : (name || 'utilizador'))
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '')
    .slice(0, 20) || 'utilizador';
  let username = base;
  let n = 0;
  for (;;) {
    const [dup] = await pool.query('SELECT id FROM users WHERE username = ?', [username]);
    if (!dup.length) break;
    n += 1;
    username = base.slice(0, 18) + n;
  }

  const emailHash = email ? hash(email) : null;
  const fallbackEmail = email || `${provider}_${subject}@oauth.abota.local`;
  const cleanName = name || 'Utilizador';

  const [result] = await pool.query(
    `INSERT INTO users (full_name, username, email, email_hash, password_hash, role, oauth_provider, oauth_subject)
     VALUES (?, ?, ?, ?, NULL, 'member', ?, ?)`,
    [cleanName, username, encrypt(fallbackEmail), emailHash, provider, subject]
  );

  const [free] = await pool.query("SELECT id FROM plans WHERE code = 'free'");
  if (free.length) {
    await pool.query(
      "UPDATE users SET plan_id = ?, subscription_status = 'active', subscription_ends_at = NULL WHERE id = ?",
      [free[0].id, result.insertId]
    );
  }

  const [created] = await pool.query('SELECT * FROM users WHERE id = ?', [result.insertId]);
  await logAudit(result.insertId, 'register_oauth', 'users', result.insertId);
  return created[0];
}

// Responde com sessão (ou pede 2FA se a conta tiver 2FA ativo)
async function respondWithSession(res, user, action) {
  if (user.two_factor_enabled) {
    const twoFactorToken = jwt.sign({ id: user.id, two_factor: true }, process.env.JWT_SECRET, { expiresIn: '2m' });
    return res.json({ two_factor_required: true, two_factor_token: twoFactorToken });
  }
  await pool.query('UPDATE users SET failed_login_attempts = 0, locked_until = NULL WHERE id = ?', [user.id]);
  await logAudit(user.id, action, 'users', user.id);
  const refreshToken = await issueRefreshToken(user.id);
  res.json({ token: buildToken(user), refresh_token: refreshToken, user: sanitize(user) });
}

exports.googleLogin = async (req, res, next) => {
  try {
    const { credential } = req.body;
    if (!credential) return res.status(400).json({ message: 'Credencial do Google em falta.' });
    if (!process.env.GOOGLE_CLIENT_ID) {
      return res.status(503).json({ message: 'Login com Google ainda não configurado.' });
    }
    const profile = await verifyGoogleIdToken(credential);
    if (!profile.email || !profile.email_verified) {
      return res.status(401).json({ message: 'Conta Google sem email verificado.' });
    }
    const user = await findOrCreateOAuthUser('google', { sub: profile.sub, email: profile.email, name: profile.name });
    await respondWithSession(res, user, 'login_google');
  } catch (err) {
    if (err.name === 'TokenExpiredError' || err.name === 'JsonWebTokenError' || err.name === 'NotBeforeError') {
      return res.status(401).json({ message: 'Credencial do Google inválida ou expirada.' });
    }
    next(err);
  }
};

exports.appleLogin = async (req, res, next) => {
  try {
    const { id_token, name, email } = req.body;
    if (!id_token) return res.status(400).json({ message: 'Token de identidade da Apple em falta.' });
    if (!process.env.APPLE_CLIENT_ID) {
      return res.status(503).json({ message: 'Login com Apple ainda não configurado.' });
    }
    const profile = await verifyAppleIdToken(id_token);
    const user = await findOrCreateOAuthUser('apple', { sub: profile.sub, email: profile.email || email, name: name });
    await respondWithSession(res, user, 'login_apple');
  } catch (err) {
    if (err.name === 'TokenExpiredError' || err.name === 'JsonWebTokenError' || err.name === 'NotBeforeError') {
      return res.status(401).json({ message: 'Credencial da Apple inválida ou expirada.' });
    }
    next(err);
  }
};

// ============================================================
// "Meus dados" (RGPD) — exportar e apagar conta
// ============================================================

exports.exportData = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const [users] = await pool.query('SELECT * FROM users WHERE id = ?', [userId]);
    if (!users.length) return res.status(404).json({ message: 'Utilizador não encontrado.' });
    const u = users[0];

    const [groups] = await pool.query(
      `SELECT g.name, g.description, g.contribution_amount, g.status,
              gm.role_in_group, gm.member_number, gm.entry_date, gm.status AS member_status, gm.rules_accepted_at
       FROM group_members gm
       JOIN abota_groups g ON g.id = gm.group_id
       WHERE gm.user_id = ?
       ORDER BY g.name`,
      [userId]
    );
    const [invoices] = await pool.query(
      'SELECT id, stripe_invoice_id, plan_name, amount, currency, status, invoice_url, created_at FROM invoices WHERE user_id = ?',
      [userId]
    );
    const [subscription] = await pool.query(
      `SELECT p.name AS plan_name, p.code AS plan_code, p.price, p.currency, u.subscription_status, u.subscription_ends_at
       FROM users u LEFT JOIN plans p ON p.id = u.plan_id WHERE u.id = ?`,
      [userId]
    );

    await logAudit(userId, 'data_export', 'users', userId);
    res.json({
      exported_at: new Date().toISOString(),
      profile: {
        full_name: u.full_name,
        username: u.username,
        email: u.email ? decrypt(u.email) : null,
        phone: u.phone ? decrypt(u.phone) : null,
        role: u.role,
        created_at: u.created_at,
        oauth_provider: u.oauth_provider || null
      },
      subscription: subscription[0] || null,
      groups,
      invoices
    });
  } catch (err) {
    next(err);
  }
};

exports.deleteAccount = async (req, res, next) => {
  try {
    const userId = req.user.id;
    // Anonimiza os dados pessoais mas preserva os registos financeiros do grupo
    const random = crypto.randomBytes(8).toString('hex');
    const anonEmail = `deleted_${random}@abota.local`;
    await pool.query(
      `UPDATE users SET
         full_name = 'Utilizador apagado',
         username = ?,
         email = ?,
         email_hash = ?,
         phone = NULL,
         avatar_url = NULL,
         avatar_data = NULL,
         password_hash = NULL,
         oauth_provider = NULL,
         oauth_subject = NULL,
         two_factor_secret = NULL,
         two_factor_enabled = 0,
         is_active = 0
       WHERE id = ?`,
      [`deleted_${random}`, encrypt(anonEmail), hash(anonEmail), userId]
    );
    await pool.query('UPDATE refresh_tokens SET revoked_at = NOW() WHERE user_id = ? AND revoked_at IS NULL', [userId]);
    await logAudit(userId, 'account_deleted', 'users', userId);
    res.json({ message: 'Conta apagada. Os dados pessoais foram removidos.' });
  } catch (err) {
    next(err);
  }
};