const mysql = require('mysql2/promise');
(async () => {
  const c = await mysql.createConnection({ host: 'localhost', user: 'root', password: 'Bambi', database: 'abota_digital', allowPublicKeyRetrieval: true });
  await c.query("ALTER TABLE users ADD COLUMN oauth_provider ENUM('google','apple') NULL AFTER two_factor_enabled, ADD COLUMN oauth_subject VARCHAR(255) NULL AFTER oauth_provider, MODIFY COLUMN password_hash VARCHAR(255) NULL");
  await c.query('CREATE INDEX idx_users_oauth ON users(oauth_provider, oauth_subject)');
  const [cols] = await c.query('SHOW COLUMNS FROM users LIKE \"oauth_provider\"');
  console.log('OAUTH_COL_EXISTS=' + (cols.length > 0));
  await c.end();
})().catch((e) => { console.error(e.message); process.exit(1); });