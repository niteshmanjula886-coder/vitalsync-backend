const mysql = require('mysql2/promise');
const { config, assertSafeTestEnvironment } = require('../config/env');

async function createTestPool(overrideDbName = null) {
  assertSafeTestEnvironment();
  const dbName = overrideDbName || config.db.name;
  if (dbName === 'vitalsync' || dbName === 'vitalsync_db') {
    throw new Error(`Safety Guard: Refusing to open pool against non-test DB "${dbName}"`);
  }
  const pool = mysql.createPool({
    host: config.db.host,
    port: config.db.port,
    user: config.db.user,
    password: config.db.password,
    database: dbName,
    waitForConnections: true,
    connectionLimit: 5,
    multipleStatements: true
  });
  pool.on('connection', (conn) => {
    conn.query("SET SESSION sql_mode=(SELECT REPLACE(REPLACE(REPLACE(@@sql_mode,'STRICT_TRANS_TABLES',''),'STRICT_ALL_TABLES',''),'ONLY_FULL_GROUP_BY',''))");
  });
  return pool;
}

module.exports = { createTestPool };
