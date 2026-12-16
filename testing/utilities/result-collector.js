const fs = require('fs');
const path = require('path');

const REPORTS_JSON_DIR = path.resolve(__dirname, '../reports/json');

function ensureDir(dirPath) {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
}

function maskSensitive(obj) {
  if (obj === null || obj === undefined) return obj;
  if (typeof obj === 'string') {
    return obj.replace(/(password|token|authorization|bearer|secret|api[_-]?key)=([^&\s]+)/gi, '$1=***MASKED***');
  }
  if (Array.isArray(obj)) return obj.map(maskSensitive);
  if (typeof obj === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(obj)) {
      if (/password|token|secret|authorization|cookie/i.test(k)) {
        out[k] = '***MASKED***';
      } else {
        out[k] = maskSensitive(v);
      }
    }
    return out;
  }
  return obj;
}

class SuiteResultCollector {
  constructor(suiteName) {
    this.suiteName = suiteName;
    this.records = [];
  }

  record({
    id,
    module,
    platform,
    category,
    scenario,
    preconditions = 'Isolated local test environment active',
    testData = '',
    steps = '',
    expected = '',
    actual = '',
    status = 'PASSED',
    priority = 'High',
    severity = 'Medium',
    durationMs = 0,
    evidencePath = '',
    defectRef = '',
    remarks = ''
  }) {
    this.records.push({
      id,
      module,
      platform,
      category,
      scenario,
      preconditions,
      testData: typeof testData === 'string' ? maskSensitive(testData) : JSON.stringify(maskSensitive(testData)),
      steps,
      expected,
      actual,
      status,
      priority,
      severity,
      durationMs,
      timestamp: new Date().toISOString(),
      evidencePath,
      defectRef,
      remarks
    });
  }

  save() {
    ensureDir(REPORTS_JSON_DIR);
    const outPath = path.join(REPORTS_JSON_DIR, `${this.suiteName}.json`);
    fs.writeFileSync(outPath, JSON.stringify(this.records, null, 2), 'utf8');
    return outPath;
  }
}

function saveEvidenceJson(fileName, payload) {
  const dir = path.resolve(__dirname, '../reports/logs');
  ensureDir(dir);
  const outPath = path.join(dir, fileName);
  fs.writeFileSync(outPath, JSON.stringify(maskSensitive(payload), null, 2), 'utf8');
  return path.relative(path.resolve(__dirname, '..'), outPath).replace(/\\/g, '/');
}

module.exports = { SuiteResultCollector, saveEvidenceJson, maskSensitive, ensureDir };
