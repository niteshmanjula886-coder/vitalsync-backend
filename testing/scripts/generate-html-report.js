const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const JSON_DIR = path.join(ROOT, 'reports', 'json');
const HTML_PATH = path.join(ROOT, 'reports', 'html', 'index.html');
const JUNIT_PATH = path.join(ROOT, 'reports', 'junit', 'test-results.xml');
const DEFECT_DOC_PATH = path.join(ROOT, 'documentation', 'DEFECT_REPORT.md');

function loadAllResults() {
  if (!fs.existsSync(JSON_DIR)) return [];
  const files = fs.readdirSync(JSON_DIR).filter((f) => f.endsWith('.json') && f !== 'master-results.json');
  const all = [];
  for (const f of files) {
    try {
      const arr = JSON.parse(fs.readFileSync(path.join(JSON_DIR, f), 'utf8'));
      if (Array.isArray(arr)) all.push(...arr);
    } catch {}
  }
  all.sort((a, b) => a.id.localeCompare(b.id));
  return all;
}

function escapeXml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function escapeHtml(str) {
  return escapeXml(str);
}

function generate() {
  const results = loadAllResults();
  const passed = results.filter((r) => r.status === 'PASSED').length;
  const failed = results.filter((r) => r.status === 'FAILED').length;
  const blocked = results.filter((r) => r.status === 'BLOCKED').length;
  const skipped = results.filter((r) => r.status === 'SKIPPED').length;
  const executed = passed + failed;
  const passPct = executed > 0 ? Math.round((passed / executed) * 10000) / 100 : 0;
  const coveragePct = results.length > 0 ? Math.round((executed / results.length) * 10000) / 100 : 0;

  const master = {
    generatedAt: new Date().toISOString(),
    projectName: 'VitalSync Full-Stack Health & Fitness OS',
    totals: {
      total: results.length,
      executed,
      passed,
      failed,
      blocked,
      skipped,
      passPercentage: passPct,
      executionCoveragePercentage: coveragePct
    },
    results
  };

  fs.mkdirSync(path.dirname(HTML_PATH), { recursive: true });
  fs.mkdirSync(path.dirname(JUNIT_PATH), { recursive: true });
  fs.mkdirSync(path.dirname(DEFECT_DOC_PATH), { recursive: true });

  fs.writeFileSync(path.join(JSON_DIR, 'master-results.json'), JSON.stringify(master, null, 2));

  // JUnit XML
  const junitCases = results.map((r) => {
    const timeSec = ((r.durationMs || 0) / 1000).toFixed(3);
    if (r.status === 'FAILED') {
      return `    <testcase classname="${escapeXml(r.category)}" name="${escapeXml(r.id + ': ' + r.scenario)}" time="${timeSec}">\n      <failure message="${escapeXml(r.actual)}"/>\n    </testcase>`;
    }
    if (r.status === 'BLOCKED' || r.status === 'SKIPPED') {
      return `    <testcase classname="${escapeXml(r.category)}" name="${escapeXml(r.id + ': ' + r.scenario)}" time="${timeSec}">\n      <skipped message="${escapeXml(r.actual || r.remarks)}"/>\n    </testcase>`;
    }
    return `    <testcase classname="${escapeXml(r.category)}" name="${escapeXml(r.id + ': ' + r.scenario)}" time="${timeSec}"/>`;
  }).join('\n');

  const junitXml = `<?xml version="1.0" encoding="UTF-8"?>\n<testsuite name="VitalSync Master QA Suite" tests="${results.length}" failures="${failed}" skipped="${blocked + skipped}">\n${junitCases}\n</testsuite>\n`;
  fs.writeFileSync(JUNIT_PATH, junitXml, 'utf8');

  // HTML Report
  const rowsHtml = results.map((r, idx) => {
    const badgeClass = r.status === 'PASSED' ? 'pass' : r.status === 'FAILED' ? 'fail' : 'block';
    const evLink = r.evidencePath ? `<a href="../../${escapeHtml(r.evidencePath)}" target="_blank">${escapeHtml(path.basename(r.evidencePath))}</a>` : '-';
    return `<tr>
      <td>${idx + 1}</td>
      <td><strong>${escapeHtml(r.id)}</strong></td>
      <td>${escapeHtml(r.module)}</td>
      <td>${escapeHtml(r.platform)}</td>
      <td>${escapeHtml(r.scenario)}</td>
      <td><span class="badge ${badgeClass}">${escapeHtml(r.status)}</span></td>
      <td>${r.durationMs || 0} ms</td>
      <td>${escapeHtml(r.actual)}</td>
      <td>${evLink}</td>
    </tr>`;
  }).join('\n');

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<title>VitalSync Master Test Report</title>
<style>
  body { font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif; background: #0b1117; color: #e5e7eb; margin: 0; padding: 24px; }
  h1 { margin: 0 0 6px; color: #34d399; }
  .meta { color: #9ca3af; font-size: 13px; margin-bottom: 20px; }
  .cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 12px; margin-bottom: 24px; }
  .card { background: #111827; border: 1px solid #1f2937; border-radius: 10px; padding: 14px; }
  .card .lbl { font-size: 12px; color: #9ca3af; }
  .card .val { font-size: 24px; font-weight: 700; margin-top: 4px; }
  table { width: 100%; border-collapse: collapse; background: #111827; border-radius: 10px; overflow: hidden; font-size: 13px; }
  th, td { padding: 10px 12px; border-bottom: 1px solid #1f2937; text-align: left; vertical-align: top; }
  th { background: #1f2937; color: #f3f4f6; position: sticky; top: 0; }
  .badge { padding: 3px 8px; border-radius: 999px; font-size: 11px; font-weight: 700; }
  .pass { background: #064e3b; color: #34d399; }
  .fail { background: #7f1d1d; color: #fca5a5; }
  .block { background: #78350f; color: #fde68a; }
  a { color: #38bdf8; }
</style>
</head>
<body>
  <h1>VitalSync Master Software Test Report</h1>
  <div class="meta">Generated: ${escapeHtml(master.generatedAt)} | Total Designed: ${results.length} | Executed: ${executed} | Pass Rate (Executed): ${passPct}% | Execution Coverage: ${coveragePct}%</div>
  <div class="cards">
    <div class="card"><div class="lbl">Total Test Cases</div><div class="val">${results.length}</div></div>
    <div class="card"><div class="lbl">Executed</div><div class="val">${executed}</div></div>
    <div class="card"><div class="lbl">Passed</div><div class="val" style="color:#34d399">${passed}</div></div>
    <div class="card"><div class="lbl">Failed</div><div class="val" style="color:#f87171">${failed}</div></div>
    <div class="card"><div class="lbl">Blocked (No ADB)</div><div class="val" style="color:#fbbf24">${blocked}</div></div>
    <div class="card"><div class="lbl">Executed Pass %</div><div class="val">${passPct}%</div></div>
  </div>
  <table>
    <thead><tr><th>#</th><th>ID</th><th>Module</th><th>Platform</th><th>Scenario</th><th>Status</th><th>Duration</th><th>Actual Result</th><th>Evidence</th></tr></thead>
    <tbody>${rowsHtml}</tbody>
  </table>
</body>
</html>`;
  fs.writeFileSync(HTML_PATH, html, 'utf8');

  // Defect Report Markdown
  const failedCases = results.filter((r) => r.status === 'FAILED');
  let defectMd = `# VitalSync Defect Register\n\nGenerated: ${master.generatedAt}\n\n`;
  if (failedCases.length === 0) {
    defectMd += `No failed test cases were recorded in the latest automated execution.\n\nNote: ${blocked} Android Appium test cases are recorded as **BLOCKED** because no Android emulator or physical ADB device was attached during execution.\n`;
  } else {
    defectMd += `| Defect ID | Test ID | Module | Platform | Severity | Actual Result |\n|---|---|---|---|---|---|\n`;
    failedCases.forEach((f, idx) => {
      defectMd += `| DEF-${String(idx + 1).padStart(3, '0')} | ${f.id} | ${f.module} | ${f.platform} | ${f.severity || 'Medium'} | ${String(f.actual).replace(/\|/g, '/')} |\n`;
    });
  }
  fs.writeFileSync(DEFECT_DOC_PATH, defectMd, 'utf8');

  console.log(`[report:html] Generated HTML (${HTML_PATH}), JUnit (${JUNIT_PATH}), master-results.json, and DEFECT_REPORT.md`);
}

generate();
