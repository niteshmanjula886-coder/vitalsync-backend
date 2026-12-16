const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const testsDir = path.join(ROOT, 'tests');

function walk(dir) {
  let out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out = out.concat(walk(full));
    else if (entry.name.endsWith('.test.js')) out.push(full);
  }
  return out;
}

const idRegex = /\b(WEB|AND|API|DB|INT|VAL|AUTH|SEC|PERF|ACC|REL|AI)-(\d{3})\b/g;
const byPrefix = {};
const allIds = new Set();

for (const file of walk(testsDir)) {
  const content = fs.readFileSync(file, 'utf8');
  let m;
  while ((m = idRegex.exec(content)) !== null) {
    const fullId = `${m[1]}-${m[2]}`;
    allIds.add(fullId);
    byPrefix[m[1]] = byPrefix[m[1]] || new Set();
    byPrefix[m[1]].add(fullId);
  }
}

const mins = {
  WEB: 80, AND: 80, API: 70, DB: 25, INT: 30, VAL: 30,
  AUTH: 20, SEC: 25, PERF: 15, ACC: 15, REL: 10, AI: 1
};

const rows = Object.keys(mins).map((k) => {
  const count = byPrefix[k] ? byPrefix[k].size : 0;
  return { Prefix: k, UniqueCount: count, MinimumRequired: mins[k], Status: count >= mins[k] ? 'OK' : 'SHORT' };
});

console.table(rows);
console.log(`Total unique test cases across framework: ${allIds.size} (Minimum required: 400)`);
if (allIds.size < 400 || rows.some((r) => r.Status !== 'OK')) {
  process.exitCode = 1;
}
