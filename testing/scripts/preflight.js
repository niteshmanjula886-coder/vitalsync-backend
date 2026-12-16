const { execSync } = require('child_process');
const fs = require('fs');
const axios = require('axios');
const mysql = require('mysql2/promise');
const { config, assertSafeTestEnvironment } = require('../config/env');

async function runPreflight() {
  assertSafeTestEnvironment();
  const checks = [];

  // 1. Node
  checks.push({ name: 'Node.js', status: 'OK', detail: process.version });

  // 2. MySQL
  try {
    const conn = await mysql.createConnection({
      host: config.db.host,
      port: config.db.port,
      user: config.db.user,
      password: config.db.password
    });
    await conn.query('SELECT 1');
    await conn.end();
    checks.push({ name: 'MySQL', status: 'OK', detail: `${config.db.host}:${config.db.port}` });
  } catch (e) {
    checks.push({ name: 'MySQL', status: 'FAIL', detail: e.message });
  }

  // 3. Backend API
  try {
    const res = await axios.get(`${config.apiBaseUrl}/check_connection.php`, { timeout: 5000, validateStatus: () => true });
    checks.push({ name: 'PHP Backend', status: res.status === 200 ? 'OK' : 'WARN', detail: `HTTP ${res.status}` });
  } catch (e) {
    checks.push({ name: 'PHP Backend', status: 'FAIL', detail: e.message });
  }

  // 4. Web App
  try {
    const res = await axios.get(config.webBaseUrl, { timeout: 5000, validateStatus: () => true });
    checks.push({ name: 'Web App (Vite)', status: res.status === 200 ? 'OK' : 'WARN', detail: `HTTP ${res.status}` });
  } catch (e) {
    checks.push({ name: 'Web App (Vite)', status: 'FAIL', detail: e.message });
  }

  // 5. ADB / Android Device
  let adbDevices = '';
  try {
    const adbPath = `${process.env.LOCALAPPDATA}\\Android\\Sdk\\platform-tools\\adb.exe`;
    if (fs.existsSync(adbPath)) {
      adbDevices = execSync(`"${adbPath}" devices`, { encoding: 'utf8' }).trim();
      const online = adbDevices.split('\n').slice(1).filter((l) => /\tdevice$/.test(l.trim()));
      checks.push({
        name: 'Android ADB Device',
        status: online.length > 0 ? 'OK' : 'BLOCKED',
        detail: online.length > 0 ? online.join(', ') : 'No attached device/emulator (Android Appium tests will be marked BLOCKED)'
      });
    } else {
      checks.push({ name: 'Android ADB Device', status: 'BLOCKED', detail: 'adb.exe not found' });
    }
  } catch (e) {
    checks.push({ name: 'Android ADB Device', status: 'BLOCKED', detail: e.message });
  }

  console.table(checks);
  const fatal = checks.filter((c) => c.status === 'FAIL');
  if (fatal.length > 0) {
    process.exitCode = 1;
  }
}

runPreflight();
