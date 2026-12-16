const { createTestPool } = require('../../utilities/db-client');
const { config } = require('../../config/env');
const { SuiteResultCollector } = require('../../utilities/result-collector');

describe('VitalSync Database Test Suite (DB-001 to DB-030)', function () {
  this.timeout(20000);
  const collector = new SuiteResultCollector('database');
  let pool;
  let testUserId;

  async function runDbCase(id, module, scenario, fn) {
    const start = Date.now();
    let status = 'PASSED';
    let actual = 'Assertion passed on isolated vitalsync_test DB';
    try {
      await fn();
    } catch (err) {
      status = 'FAILED';
      actual = err.message;
      throw err;
    } finally {
      collector.record({
        id,
        module,
        platform: 'MySQL Database',
        category: 'Database Testing',
        scenario,
        testData: `DB=${config.db.name}`,
        steps: 'Execute SQL validation against vitalsync_test',
        expected: 'Constraint/query assertion succeeds',
        actual,
        status,
        durationMs: Date.now() - start
      });
    }
  }

  before(async function () {
    pool = await createTestPool();
    const [[row]] = await pool.query('SELECT id FROM users WHERE email = ? LIMIT 1', [config.testUser.email]);
    testUserId = row.id;
  });

  after(async function () {
    collector.save();
    if (pool) await pool.end();
  });

  it('DB-001: Verify isolated test database connectivity', async function () {
    await runDbCase('DB-001', 'Database', 'Verify MySQL connection to vitalsync_test', async () => {
      const [[row]] = await pool.query('SELECT DATABASE() AS db');
      expect(row.db).to.equal(config.db.name);
    });
  });

  const requiredTables = [
    ['DB-002', 'users'],
    ['DB-003', 'user_profiles'],
    ['DB-004', 'user_health_goals'],
    ['DB-005', 'vitals_logs'],
    ['DB-006', 'vitals_readings'],
    ['DB-007', 'hydration_logs'],
    ['DB-008', 'steps_logs'],
    ['DB-009', 'sleep_records'],
    ['DB-010', 'activity_sessions'],
    ['DB-011', 'gym_workouts'],
    ['DB-012', 'gym_nutrition_logs'],
    ['DB-013', 'food_items'],
    ['DB-014', 'ai_chat_sessions'],
    ['DB-015', 'ai_chat_messages']
  ];

  for (const [id, table] of requiredTables) {
    it(`${id}: Verify required table "${table}" exists`, async function () {
      await runDbCase(id, 'Schema', `Required table ${table} exists`, async () => {
        const [rows] = await pool.query('SHOW TABLES LIKE ?', [table]);
        expect(rows.length).to.equal(1);
      });
    });
  }

  it('DB-016: Verify primary key constraint on users.id', async function () {
    await runDbCase('DB-016', 'Constraints', 'Primary key exists on users.id', async () => {
      const [rows] = await pool.query("SHOW KEYS FROM users WHERE Key_name = 'PRIMARY'");
      expect(rows[0].Column_name).to.equal('id');
    });
  });

  it('DB-017: Verify unique constraint on users.email prevents duplicate emails', async function () {
    await runDbCase('DB-017', 'Constraints', 'Duplicate email rejected', async () => {
      let failed = false;
      try {
        await pool.query("INSERT INTO users (name, email, password_hash) VALUES ('Dup', ?, 'hash')", [config.testUser.email]);
      } catch (e) {
        failed = true;
        expect(e.code).to.equal('ER_DUP_ENTRY');
      }
      expect(failed).to.equal(true);
    });
  });

  it('DB-018: Verify NOT NULL constraint on users.email', async function () {
    await runDbCase('DB-018', 'Constraints', 'NULL email rejected', async () => {
      let failed = false;
      try {
        await pool.query("INSERT INTO users (name, email, password_hash) VALUES ('NullEmail', NULL, 'hash')");
      } catch {
        failed = true;
      }
      expect(failed).to.equal(true);
    });
  });

  it('DB-019: Verify vitals_logs data insertion and retrieval', async function () {
    await runDbCase('DB-019', 'CRUD', 'Insert and retrieve vital log', async () => {
      const [ins] = await pool.query(
        "INSERT INTO vitals_logs (user_id, heart_rate, spo2, source, logged_at) VALUES (?, 72, 98, '[QA] DB Test', NOW())",
        [testUserId]
      );
      expect(ins.insertId).to.be.greaterThan(0);
      const [[row]] = await pool.query('SELECT heart_rate, spo2 FROM vitals_logs WHERE id = ?', [ins.insertId]);
      expect(row.heart_rate).to.equal(72);
      expect(row.spo2).to.equal(98);
      await pool.query('DELETE FROM vitals_logs WHERE id = ?', [ins.insertId]);
    });
  });

  it('DB-020: Verify vitals_logs modification', async function () {
    await runDbCase('DB-020', 'CRUD', 'Update vital log row', async () => {
      const [ins] = await pool.query(
        "INSERT INTO vitals_logs (user_id, heart_rate, source, logged_at) VALUES (?, 70, '[QA] Update', NOW())",
        [testUserId]
      );
      await pool.query('UPDATE vitals_logs SET heart_rate = 78 WHERE id = ?', [ins.insertId]);
      const [[row]] = await pool.query('SELECT heart_rate FROM vitals_logs WHERE id = ?', [ins.insertId]);
      expect(row.heart_rate).to.equal(78);
      await pool.query('DELETE FROM vitals_logs WHERE id = ?', [ins.insertId]);
    });
  });

  it('DB-021: Verify vitals_logs deletion', async function () {
    await runDbCase('DB-021', 'CRUD', 'Delete vital log row', async () => {
      const [ins] = await pool.query(
        "INSERT INTO vitals_logs (user_id, heart_rate, source, logged_at) VALUES (?, 75, '[QA] Delete', NOW())",
        [testUserId]
      );
      await pool.query('DELETE FROM vitals_logs WHERE id = ?', [ins.insertId]);
      const [rows] = await pool.query('SELECT id FROM vitals_logs WHERE id = ?', [ins.insertId]);
      expect(rows.length).to.equal(0);
    });
  });

  it('DB-022: Verify transaction commit persists record', async function () {
    await runDbCase('DB-022', 'Transactions', 'Transaction commit persists hydration log', async () => {
      const conn = await pool.getConnection();
      try {
        await conn.beginTransaction();
        const [ins] = await conn.query(
          "INSERT INTO hydration_logs (user_id, volume_ml, intake_ml, target_ml, logged_date, date_string) VALUES (?, 300, 300, 2500, CURDATE(), DATE_FORMAT(CURDATE(), '%Y-%m-%d'))",
          [testUserId]
        );
        await conn.commit();
        const [rows] = await conn.query('SELECT id FROM hydration_logs WHERE id = ?', [ins.insertId]);
        expect(rows.length).to.equal(1);
        await conn.query('DELETE FROM hydration_logs WHERE id = ?', [ins.insertId]);
      } finally {
        conn.release();
      }
    });
  });

  it('DB-023: Verify transaction rollback reverts record', async function () {
    await runDbCase('DB-023', 'Transactions', 'Transaction rollback reverts hydration log', async () => {
      const conn = await pool.getConnection();
      let insertedId = 0;
      try {
        await conn.beginTransaction();
        const [ins] = await conn.query(
          "INSERT INTO hydration_logs (user_id, volume_ml, intake_ml, target_ml, logged_date, date_string) VALUES (?, 450, 450, 2500, CURDATE(), DATE_FORMAT(CURDATE(), '%Y-%m-%d'))",
          [testUserId]
        );
        insertedId = ins.insertId;
        await conn.rollback();
        const [rows] = await conn.query('SELECT id FROM hydration_logs WHERE id = ?', [insertedId]);
        expect(rows.length).to.equal(0);
      } finally {
        conn.release();
      }
    });
  });

  it('DB-024: Verify default values on user_health_goals', async function () {
    await runDbCase('DB-024', 'Schema', 'Verify seeded user_health_goals defaults', async () => {
      const [[row]] = await pool.query('SELECT target_steps, target_water_ml FROM user_health_goals WHERE user_id = ?', [testUserId]);
      expect(row.target_steps).to.be.at.least(1000);
      expect(row.target_water_ml).to.be.at.least(500);
    });
  });

  it('DB-025: Verify data type consistency on numeric columns', async function () {
    await runDbCase('DB-025', 'Schema', 'Verify numeric data types in vitals_logs', async () => {
      const [cols] = await pool.query("SHOW COLUMNS FROM vitals_logs WHERE Field IN ('heart_rate','spo2','systolic_bp','diastolic_bp')");
      expect(cols.length).to.equal(4);
      for (const c of cols) {
        expect(c.Type.toLowerCase()).to.include('int');
      }
    });
  });

  it('DB-026: Verify timestamp consistency on created_at', async function () {
    await runDbCase('DB-026', 'Timestamps', 'Verify created_at timestamp auto-populates', async () => {
      const [ins] = await pool.query(
        "INSERT INTO vitals_logs (user_id, heart_rate, source, logged_at) VALUES (?, 71, '[QA] TS', NOW())",
        [testUserId]
      );
      const [[row]] = await pool.query('SELECT created_at FROM vitals_logs WHERE id = ?', [ins.insertId]);
      expect(row.created_at).to.not.equal(null);
      await pool.query('DELETE FROM vitals_logs WHERE id = ?', [ins.insertId]);
    });
  });

  it('DB-027: Verify seed user and profile relationship consistency', async function () {
    await runDbCase('DB-027', 'Relationships', 'User joins cleanly with user_profiles', async () => {
      const [[row]] = await pool.query(
        'SELECT u.id, p.user_id, p.full_name FROM users u INNER JOIN user_profiles p ON u.id = p.user_id WHERE u.id = ?',
        [testUserId]
      );
      expect(row.id).to.equal(row.user_id);
    });
  });

  it('DB-028: Verify UTF8MB4 Tamil/Unicode persistence in vitals_readings', async function () {
    await runDbCase('DB-028', 'Encoding', 'UTF8MB4 Tamil text persists cleanly', async () => {
      const tamilText = 'வணக்கம் வைட்டல்சிங்க்';
      const [ins] = await pool.query(
        "INSERT INTO vitals_readings (user_id, reading_type, value_numeric, value_text, unit, status_label, source, recorded_at) VALUES (?, 'heart_rate', 72, ?, 'bpm', 'Normal', '[QA] UTF8', NOW())",
        [testUserId, tamilText]
      );
      const [[row]] = await pool.query('SELECT value_text FROM vitals_readings WHERE id = ?', [ins.insertId]);
      expect(row.value_text).to.equal(tamilText);
      await pool.query('DELETE FROM vitals_readings WHERE id = ?', [ins.insertId]);
    });
  });

  it('DB-029: Verify steps_logs daily aggregation query', async function () {
    await runDbCase('DB-029', 'Aggregation', 'Verify steps_logs query consistency', async () => {
      const [ins] = await pool.query(
        'INSERT INTO steps_logs (user_id, step_count, target_steps, distance_km, calories_kcal, active_minutes, logged_date) VALUES (?, 4200, 8000, 3.19, 168, 42, CURDATE())',
        [testUserId]
      );
      const [[row]] = await pool.query(
        'SELECT MAX(step_count) AS max_steps FROM steps_logs WHERE user_id = ? AND logged_date = CURDATE()',
        [testUserId]
      );
      expect(Number(row.max_steps)).to.be.at.least(4200);
      await pool.query('DELETE FROM steps_logs WHERE id = ?', [ins.insertId]);
    });
  });

  it('DB-030: Verify test data cleanup leaves zero [QA] rows in vitals_logs', async function () {
    await runDbCase('DB-030', 'Cleanup', 'Cleanup removes QA test records', async () => {
      await pool.query("DELETE FROM vitals_logs WHERE source LIKE '%[QA]%'");
      const [[row]] = await pool.query("SELECT COUNT(*) AS cnt FROM vitals_logs WHERE source LIKE '%[QA]%'");
      expect(Number(row.cnt)).to.equal(0);
    });
  });
});
