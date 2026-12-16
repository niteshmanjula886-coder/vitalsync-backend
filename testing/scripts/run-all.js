const { spawnSync } = require('child_process');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const suites = [
  'database',
  'auth',
  'validation',
  'api',
  'integration',
  'security',
  'reliability',
  'ai',
  'web',
  'accessibility',
  'performance',
  'android'
];

const mandatorySuites = new Set(['database', 'auth', 'validation', 'api', 'integration', 'security', 'reliability', 'ai']);
const summary = [];
let mandatoryFailed = false;

for (const s of suites) {
  console.log(`\n=== Running suite: ${s} ===`);
  const res = spawnSync(process.execPath, [path.join(__dirname, 'run-suite.js'), s], {
    cwd: ROOT,
    stdio: 'inherit'
  });
  const code = res.status ?? 1;
  summary.push({ suite: s, exitCode: code });
  if (code !== 0 && mandatorySuites.has(s)) {
    mandatoryFailed = true;
  }
}

console.log('\n=== Consolidating Reports ===');
spawnSync(process.execPath, [path.join(__dirname, 'generate-reports.js')], { cwd: ROOT, stdio: 'inherit' });

console.log('\n=== Cleaning Up Disposable QA Data ===');
spawnSync(process.execPath, [path.join(__dirname, 'cleanup.js')], { cwd: ROOT, stdio: 'inherit' });

console.table(summary);
if (mandatoryFailed) {
  process.exitCode = 1;
}
