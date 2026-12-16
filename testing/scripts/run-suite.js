const { spawnSync } = require('child_process');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const suite = process.argv[2] || 'smoke';

const suiteMap = {
  smoke: [
    'tests/api/api.test.js',
    'tests/database/database.test.js'
  ],
  web: ['tests/web/web.test.js'],
  android: ['tests/android/android.test.js'],
  api: ['tests/api/api.test.js'],
  database: ['tests/database/database.test.js'],
  integration: ['tests/integration/integration.test.js'],
  validation: ['tests/validation/validation.test.js'],
  auth: ['tests/auth/auth.test.js'],
  security: ['tests/security/security.test.js'],
  performance: ['tests/performance/performance.test.js'],
  accessibility: ['tests/accessibility/accessibility.test.js'],
  reliability: ['tests/reliability/reliability.test.js'],
  ai: ['tests/ai/ai.test.js'],
  regression: [
    'tests/api/api.test.js',
    'tests/database/database.test.js',
    'tests/auth/auth.test.js',
    'tests/validation/validation.test.js',
    'tests/integration/integration.test.js',
    'tests/security/security.test.js',
    'tests/reliability/reliability.test.js',
    'tests/ai/ai.test.js',
    'tests/web/web.test.js',
    'tests/accessibility/accessibility.test.js'
  ]
};

const targets = suiteMap[suite];
if (!targets) {
  console.error(`Unknown suite: ${suite}`);
  process.exit(1);
}

const mochaBin = path.join(ROOT, 'node_modules', 'mocha', 'bin', 'mocha.js');
const args = [
  mochaBin,
  '--config',
  path.join(ROOT, '.mocharc.json'),
  ...(suite === 'smoke' ? ['--grep', 'API-001|API-002|DB-001'] : []),
  ...targets
];

const res = spawnSync(process.execPath, args, { cwd: ROOT, stdio: 'inherit' });
process.exit(res.status ?? 1);
