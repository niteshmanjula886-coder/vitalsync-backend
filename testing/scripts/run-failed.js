const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const masterPath = path.join(ROOT, 'reports', 'json', 'master-results.json');

if (!fs.existsSync(masterPath)) {
  console.log('[test:failed] No master-results.json found. Run npm run test:all first.');
  process.exit(0);
}

const master = JSON.parse(fs.readFileSync(masterPath, 'utf8'));
const failed = (master.results || []).filter((r) => r.status === 'FAILED');
if (failed.length === 0) {
  console.log('[test:failed] Zero failed test cases to rerun.');
  process.exit(0);
}

const suiteByPrefix = {
  WEB: 'web',
  AND: 'android',
  API: 'api',
  DB: 'database',
  INT: 'integration',
  VAL: 'validation',
  AUTH: 'auth',
  SEC: 'security',
  PERF: 'performance',
  ACC: 'accessibility',
  REL: 'reliability',
  AI: 'ai'
};

const suitesToRun = [...new Set(failed.map((f) => suiteByPrefix[f.id.split('-')[0]]).filter(Boolean))];
for (const s of suitesToRun) {
  console.log(`[test:failed] Rerunning suite: ${s}`);
  spawnSync(process.execPath, [path.join(__dirname, 'run-suite.js'), s], { cwd: ROOT, stdio: 'inherit' });
}
spawnSync(process.execPath, [path.join(__dirname, 'generate-reports.js')], { cwd: ROOT, stdio: 'inherit' });
