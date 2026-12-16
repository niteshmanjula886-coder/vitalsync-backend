const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

function isLocalTarget(urlStr) {
  if (!urlStr) return false;
  try {
    const u = new URL(urlStr);
    return ['localhost', '127.0.0.1', '::1'].includes(u.hostname);
  } catch {
    return false;
  }
}

const config = {
  webBaseUrl: (process.env.WEB_BASE_URL || 'http://localhost:5173').replace(/\/$/, ''),
  apiBaseUrl: (process.env.API_BASE_URL || 'http://localhost/vitalsync_background').replace(/\/$/, ''),
  androidAppPath: process.env.ANDROID_APP_PATH || '',
  androidPackage: process.env.ANDROID_PACKAGE || 'com.simats.vitalsync',
  androidActivity: process.env.ANDROID_ACTIVITY || '.MainActivity',
  appiumServerUrl: process.env.APPIUM_SERVER_URL || 'http://127.0.0.1:4723',
  androidDeviceName: process.env.ANDROID_DEVICE_NAME || 'Android Emulator',
  androidPlatformVersion: process.env.ANDROID_PLATFORM_VERSION || '14',
  testUser: {
    name: process.env.TEST_USER_NAME || 'VitalSync QA User',
    email: process.env.TEST_USER_EMAIL || 'qa.autotest@vitalsync.test',
    password: process.env.TEST_USER_PASSWORD || 'QaVitalSync#2026!'
  },
  testAdmin: {
    email: process.env.TEST_ADMIN_EMAIL || 'qa.admin@vitalsync.test',
    password: process.env.TEST_ADMIN_PASSWORD || 'QaAdminSync#2026!'
  },
  db: {
    host: process.env.TEST_DB_HOST || '127.0.0.1',
    port: Number(process.env.TEST_DB_PORT || 3306),
    name: process.env.TEST_DB_NAME || 'vitalsync_test',
    user: process.env.TEST_DB_USER || 'root',
    password: process.env.TEST_DB_PASSWORD || ''
  },
  timeout: Number(process.env.TEST_TIMEOUT || 30000),
  browser: (process.env.BROWSER || 'chrome').toLowerCase(),
  headless: String(process.env.HEADLESS || 'true').toLowerCase() === 'true',
  allowNonLocal: String(process.env.ALLOW_NON_LOCAL || 'false').toLowerCase() === 'true'
};

function assertSafeTestEnvironment() {
  if (!config.allowNonLocal) {
    if (!isLocalTarget(config.webBaseUrl) || !isLocalTarget(config.apiBaseUrl)) {
      throw new Error(
        `Safety Guard: Non-local target detected (WEB=${config.webBaseUrl}, API=${config.apiBaseUrl}). Refusing to execute against non-local/production targets.`
      );
    }
  }
  if (config.db.name === 'vitalsync' || config.db.name === 'vitalsync_db') {
    throw new Error(
      `Safety Guard: TEST_DB_NAME="${config.db.name}" points to non-isolated database. Must use an isolated test DB such as "vitalsync_test".`
    );
  }
}

module.exports = { config, assertSafeTestEnvironment, isLocalTarget };
