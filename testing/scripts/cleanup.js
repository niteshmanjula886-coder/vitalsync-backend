const mysql = require('mysql2/promise');
const { config, assertSafeTestEnvironment } = require('../config/env');

async function cleanup() {
  assertSafeTestEnvironment();
  const conn = await mysql.createConnection({
    host: config.db.host,
    port: config.db.port,
    user: config.db.user,
    password: config.db.password
  });

  // Clean synthetic records from isolated test DB
  await conn.query(`USE \`${config.db.name}\``);
  await conn.query(`DELETE FROM vitals_logs WHERE source LIKE '%[QA]%'`);
  await conn.query(`DELETE FROM hydration_logs WHERE user_id IN (SELECT id FROM users WHERE email LIKE '%@vitalsync.test')`);
  await conn.query(`DELETE FROM steps_logs WHERE user_id IN (SELECT id FROM users WHERE email LIKE '%@vitalsync.test')`);
  await conn.query(`DELETE FROM users WHERE email LIKE 'qa.temp.%@vitalsync.test'`);

  // Clean disposable synthetic test users from local backend DB if created during API/Web signup tests
  await conn.query(`USE \`vitalsync\``);
  await conn.query(`DELETE FROM users WHERE email LIKE 'qa.temp.%@vitalsync.test'`);

  await conn.end();
  console.log('[cleanup] Disposable QA test records cleaned.');
}

cleanup().catch((err) => {
  console.error('[cleanup] Failed:', err.message);
  process.exit(1);
});
