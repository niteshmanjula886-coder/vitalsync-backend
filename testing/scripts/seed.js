const mysql = require('mysql2/promise');
const axios = require('axios');
const { config, assertSafeTestEnvironment } = require('../config/env');

async function seed() {
  assertSafeTestEnvironment();

  const conn = await mysql.createConnection({
    host: config.db.host,
    port: config.db.port,
    user: config.db.user,
    password: config.db.password,
    multipleStatements: true
  });

  // 1. Create isolated test database and clone table schemas (structure only, zero production rows)
  await conn.query(`CREATE DATABASE IF NOT EXISTS \`${config.db.name}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
  const [srcTables] = await conn.query('SHOW TABLES FROM `vitalsync`');
  await conn.query(`USE \`${config.db.name}\``);
  await conn.query('SET FOREIGN_KEY_CHECKS=0');

  for (const row of srcTables) {
    const tableName = Object.values(row)[0];
    const [existing] = await conn.query(`SHOW TABLES LIKE ?`, [tableName]);
    if (existing.length === 0) {
      const [createRes] = await conn.query(`SHOW CREATE TABLE \`vitalsync\`.\`${tableName}\``);
      const createSql = createRes[0]['Create Table'];
      if (createSql) {
        await conn.query(createSql);
      }
    }
  }
  await conn.query('SET FOREIGN_KEY_CHECKS=1');

  // 2. Seed synthetic user & sample telemetry into isolated test DB
  await conn.query(
    `INSERT INTO users (full_name, name, email, password_hash, age, gender, height, weight, activity_level, primary_goal)
     VALUES (?, ?, ?, ?, 28, 'Other', 175.0, 70.0, 'Moderate', 'Improve Fitness')
     ON DUPLICATE KEY UPDATE name = VALUES(name), full_name = VALUES(full_name)`,
    [config.testUser.name, config.testUser.name, config.testUser.email, '$2y$10$SyntheticTestHashOnlyDoNotUseInProd000000000000000']
  );
  const [[userRow]] = await conn.query('SELECT id FROM users WHERE email = ? LIMIT 1', [config.testUser.email]);
  const testUid = userRow.id;

  await conn.query(
    `INSERT INTO user_profiles (user_id, full_name, age, gender, height_cm, weight_kg)
     VALUES (?, ?, 28, 'Other', 175.0, 70.0)
     ON DUPLICATE KEY UPDATE full_name = VALUES(full_name)`,
    [testUid, config.testUser.name]
  );

  await conn.query(
    `INSERT INTO user_health_goals (user_id, primary_goal, target_steps, target_sleep_hours, target_water_ml, target_weight_kg, target_calories)
     VALUES (?, 'Improve Fitness', 8000, 8.0, 2500, 70.0, 2200)
     ON DUPLICATE KEY UPDATE target_steps = VALUES(target_steps)`,
    [testUid]
  );

  await conn.end();

  // 3. Ensure synthetic QA user exists in local test backend via /auth/register.php (idempotent)
  try {
    await axios.post(
      `${config.apiBaseUrl}/auth/register.php`,
      {
        name: config.testUser.name,
        email: config.testUser.email,
        password: config.testUser.password,
        confirm_password: config.testUser.password
      },
      { validateStatus: () => true, timeout: 5000 }
    );
  } catch (e) {
    console.warn('[seed] Warning registering synthetic QA user against API:', e.message);
  }

  console.log(`[seed] Isolated test DB "${config.db.name}" schema cloned (${srcTables.length} tables) and synthetic QA user ready.`);
}

seed().catch((err) => {
  console.error('[seed] Failed:', err.message);
  process.exit(1);
});
