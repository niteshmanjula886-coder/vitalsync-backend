const { spawnSync } = require('child_process');
const path = require('path');

const scripts = ['generate-html-report.js', 'generate-excel-report.js'];
for (const s of scripts) {
  const res = spawnSync(process.execPath, [path.join(__dirname, s)], { stdio: 'inherit' });
  if (res.status !== 0) process.exitCode = res.status;
}
