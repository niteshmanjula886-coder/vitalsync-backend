const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const dirs = [
  'reports/excel',
  'reports/html',
  'reports/json',
  'reports/junit',
  'reports/screenshots/web',
  'reports/screenshots/android',
  'reports/logs',
  'reports/performance',
  'reports/security',
  'documentation'
];

for (const d of dirs) {
  const full = path.join(ROOT, d);
  if (!fs.existsSync(full)) fs.mkdirSync(full, { recursive: true });
}

const envPath = path.join(ROOT, '.env');
const envExamplePath = path.join(ROOT, '.env.example');
if (!fs.existsSync(envPath) && fs.existsSync(envExamplePath)) {
  fs.copyFileSync(envExamplePath, envPath);
  console.log('[setup] Created .env from .env.example');
}

console.log('[setup] Testing directories verified.');
