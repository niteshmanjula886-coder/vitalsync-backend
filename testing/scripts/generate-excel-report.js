const fs = require('fs');
const path = require('path');
const ExcelJS = require('exceljs');

const ROOT = path.resolve(__dirname, '..');
const MASTER_JSON = path.join(ROOT, 'reports', 'json', 'master-results.json');
const EXCEL_OUT = path.join(ROOT, 'reports', 'excel', 'MASTER_SOFTWARE_TEST_REPORT.xlsx');

function styleStatusCell(cell, status) {
  const fills = {
    PASSED: 'FFDCFCE7',
    FAILED: 'FFFEE2E2',
    BLOCKED: 'FFFEF3C7',
    SKIPPED: 'FFFFEDD5',
    'NOT EXECUTED': 'FFDBEAFE'
  };
  const fonts = {
    PASSED: 'FF166534',
    FAILED: 'FF991B1B',
    BLOCKED: 'FF92400E',
    SKIPPED: 'FF9A3412',
    'NOT EXECUTED': 'FF1E40AF'
  };
  cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: fills[status] || 'FFF3F4F6' } };
  cell.font = { bold: true, color: { argb: fonts[status] || 'FF111827' } };
}

function addTestRecordsSheet(workbook, name, rows) {
  const ws = workbook.addWorksheet(name);
  ws.views = [{ state: 'frozen', ySplit: 1 }];
  const headers = [
    'S.No', 'Test Case ID', 'Module', 'Platform', 'Test Category',
    'Test Scenario', 'Preconditions', 'Test Data', 'Execution Steps',
    'Expected Result', 'Actual Result', 'Status', 'Priority',
    'Severity', 'Duration (ms)', 'Execution Date/Time', 'Evidence Path',
    'Defect Ref', 'Remarks'
  ];
  const headerRow = ws.addRow(headers);
  headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  headerRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F172A' } };
  ws.autoFilter = { from: 'A1', to: 'S1' };

  rows.forEach((r, idx) => {
    const row = ws.addRow([
      idx + 1, r.id, r.module, r.platform, r.category,
      r.scenario, r.preconditions, r.testData, r.steps,
      r.expected, r.actual, r.status, r.priority || 'High',
      r.severity || 'Medium', r.durationMs || 0, r.timestamp,
      r.evidencePath || '-', r.defectRef || '-', r.remarks || ''
    ]);
    row.alignment = { wrapText: true, vertical: 'top' };
    styleStatusCell(row.getCell(12), r.status);
  });

  const widths = [6, 12, 16, 22, 24, 38, 24, 28, 30, 28, 32, 14, 10, 10, 13, 24, 28, 12, 28];
  widths.forEach((w, i) => { ws.getColumn(i + 1).width = w; });
  return ws;
}

async function generateExcel() {
  if (!fs.existsSync(MASTER_JSON)) {
    throw new Error('master-results.json missing; run generate-html-report.js first.');
  }
  const master = JSON.parse(fs.readFileSync(MASTER_JSON, 'utf8'));
  const results = master.results || [];

  const wb = new ExcelJS.Workbook();
  wb.creator = 'VitalSync QA Automation';
  wb.created = new Date();

  // 1. Executive Dashboard
  const dash = wb.addWorksheet('Executive Dashboard');
  dash.addRow(['VitalSync Full-Stack Master Software Test Report']).font = { size: 16, bold: true };
  dash.addRow(['Generated At', master.generatedAt]);
  dash.addRow([]);
  dash.addRow(['Metric', 'Formula / Value']).font = { bold: true };
  dash.addRow(['Total Test Cases', { formula: "COUNTA('Master Test Cases'!B2:B1000)" }]);
  dash.addRow(['Passed Tests', { formula: "COUNTIF('Master Test Cases'!L2:L1000,\"PASSED\")" }]);
  dash.addRow(['Failed Tests', { formula: "COUNTIF('Master Test Cases'!L2:L1000,\"FAILED\")" }]);
  dash.addRow(['Blocked Tests', { formula: "COUNTIF('Master Test Cases'!L2:L1000,\"BLOCKED\")" }]);
  dash.addRow(['Skipped Tests', { formula: "COUNTIF('Master Test Cases'!L2:L1000,\"SKIPPED\")" }]);
  dash.addRow(['Total Executed (Passed+Failed)', { formula: 'B6+B7' }]);
  dash.addRow(['Executed Pass Percentage', { formula: 'IF(B10>0,B6/B10,0)' }]);
  dash.getCell('B11').numFmt = '0.00%';
  dash.addRow(['Execution Coverage Percentage', { formula: 'IF(B5>0,B10/B5,0)' }]);
  dash.getCell('B12').numFmt = '0.00%';
  dash.addRow(['Average Execution Duration (ms)', { formula: "IF(B5>0,AVERAGE('Master Test Cases'!O2:O1000),0)" }]);
  dash.getColumn(1).width = 34;
  dash.getColumn(2).width = 30;

  // 2. Project Information
  const info = wb.addWorksheet('Project Information');
  info.addRow(['Field', 'Value']).font = { bold: true };
  info.addRow(['Project Name', 'VitalSync — Holistic Health, Vitals, Gym & AI OS']);
  info.addRow(['Android Package', 'com.simats.vitalsync (Kotlin / Jetpack Compose)']);
  info.addRow(['Web Application', 'React 19 + TypeScript + Vite (http://localhost:5173)']);
  info.addRow(['Backend API', 'PHP 8 + MySQLi (http://localhost/vitalsync_background)']);
  info.addRow(['Isolated Test DB', 'vitalsync_test (38 cloned tables, synthetic QA user)']);
  info.getColumn(1).width = 24;
  info.getColumn(2).width = 60;

  // 3. Master Test Cases
  addTestRecordsSheet(wb, 'Master Test Cases', results);

  // 4..15 Category Sheets
  const prefixSheets = [
    ['Web Testing', 'WEB-'],
    ['Android Testing', 'AND-'],
    ['API Testing', 'API-'],
    ['Database Testing', 'DB-'],
    ['Integration Testing', 'INT-'],
    ['Validation Testing', 'VAL-'],
    ['Authentication Testing', 'AUTH-'],
    ['Security Assessment', 'SEC-'],
    ['Performance Testing', 'PERF-'],
    ['Accessibility Testing', 'ACC-'],
    ['Reliability Testing', 'REL-'],
    ['AI Testing', 'AI-']
  ];
  for (const [sheetName, prefix] of prefixSheets) {
    addTestRecordsSheet(wb, sheetName, results.filter((r) => r.id.startsWith(prefix)));
  }

  // 16. Failed Test Cases
  const failed = results.filter((r) => r.status === 'FAILED');
  addTestRecordsSheet(wb, 'Failed Test Cases', failed);

  // 17. Blocked Test Cases
  const blocked = results.filter((r) => r.status === 'BLOCKED');
  addTestRecordsSheet(wb, 'Blocked Test Cases', blocked);

  // 18. Defect Register
  const defects = wb.addWorksheet('Defect Register');
  defects.addRow(['Defect ID', 'Test Case ID', 'Module', 'Platform', 'Severity', 'Actual Result', 'Status']).font = { bold: true };
  failed.forEach((f, idx) => {
    defects.addRow([`DEF-${String(idx + 1).padStart(3, '0')}`, f.id, f.module, f.platform, f.severity || 'Medium', f.actual, 'Open']);
  });
  defects.columns.forEach((c) => { c.width = 24; });

  // 19. Requirements Traceability
  const rtm = wb.addWorksheet('Requirements Traceability');
  rtm.addRow(['Requirement / Module', 'Test Prefix', 'Designed Count', 'Executed', 'Passed', 'Blocked']).font = { bold: true };
  for (const [sheetName, prefix] of prefixSheets) {
    const sub = results.filter((r) => r.id.startsWith(prefix));
    const p = sub.filter((r) => r.status === 'PASSED').length;
    const f = sub.filter((r) => r.status === 'FAILED').length;
    const b = sub.filter((r) => r.status === 'BLOCKED').length;
    rtm.addRow([sheetName, prefix.replace('-', ''), sub.length, p + f, p, b]);
  }
  rtm.columns.forEach((c) => { c.width = 22; });

  // 20. Execution History
  const hist = wb.addWorksheet('Execution History');
  hist.addRow(['Run Timestamp', 'Total', 'Executed', 'Passed', 'Failed', 'Blocked', 'Pass %']).font = { bold: true };
  hist.addRow([
    master.generatedAt,
    master.totals.total,
    master.totals.executed,
    master.totals.passed,
    master.totals.failed,
    master.totals.blocked,
    `${master.totals.passPercentage}%`
  ]);
  hist.columns.forEach((c) => { c.width = 20; });

  // 21. Final Quality Summary
  const qual = wb.addWorksheet('Final Quality Summary');
  qual.addRow(['Quality Gate', 'Target', 'Actual', 'Status']).font = { bold: true };
  qual.addRow(['Minimum Unique Test Cases', '>= 400', master.totals.total, master.totals.total >= 400 ? 'MET' : 'NOT MET']);
  qual.addRow(['Executed Pass Rate', '>= 95%', `${master.totals.passPercentage}%`, master.totals.passPercentage >= 95 ? 'MET' : 'REQUIRES REVIEW']);
  qual.addRow(['Zero Production Data Used', 'Isolated DB + QA User', 'vitalsync_test + qa.autotest@vitalsync.test', 'MET']);
  qual.addRow(['Android Device Execution', 'ADB Device / Emulator', `${master.totals.blocked} BLOCKED (No ADB device)`, master.totals.blocked === 0 ? 'MET' : 'BLOCKED']);
  qual.columns.forEach((c) => { c.width = 30; });

  fs.mkdirSync(path.dirname(EXCEL_OUT), { recursive: true });
  try {
    await wb.xlsx.writeFile(EXCEL_OUT);
    console.log(`[report:excel] Generated 21-worksheet workbook at ${EXCEL_OUT}`);
  } catch (err) {
    if (err && err.code === 'EBUSY') {
      const altOut = EXCEL_OUT.replace(/\.xlsx$/, `_${Date.now()}.xlsx`);
      await wb.xlsx.writeFile(altOut);
      console.log(`[report:excel] Primary Excel file locked; generated 21-worksheet workbook at ${altOut}`);
    } else {
      throw err;
    }
  }
}

generateExcel().catch((err) => {
  console.error('[report:excel] Failed:', err.message);
  process.exit(1);
});
