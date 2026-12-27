const mysql = require('mysql2/promise');
(async () => {
  const c = await mysql.createConnection({ host: 'localhost', user: 'root', password: 'Bambi', database: 'abota_digital', allowPublicKeyRetrieval: true });
  const [cols] = await c.query('SHOW COLUMNS FROM users');
  const names = cols.map((x) => x.Field);
  console.log('HAS_OAUTH_PROVIDER=' + names.includes('oauth_provider'));
  console.log('HAS_OAUTH_SUBJECT=' + names.includes('oauth_subject'));
  const pw = cols.find((x) => x.Field === 'password_hash');
  console.log('PW_NULLABLE=' + pw.Null);
  await c.end();
})().catch((e) => { console.error(e.message); process.exit(1); });