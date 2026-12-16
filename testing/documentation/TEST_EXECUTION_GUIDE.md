# Test Execution Guide

1. Start XAMPP Apache (`:80`) and MySQL (`:3306`).
2. Start Vite web dev server (`cd web-app && npm run dev -- --port 5173 --host`).
3. Run `cd testing && npm run setup && npm run preflight && npm run seed`.
4. Run `npm run verify:coverage` to confirm >= 400 unique tests.
5. Run `npm run test:all` (or individual suites like `npm run test:web`, `npm run test:api`).
6. Open `reports/html/index.html` or `reports/excel/MASTER_SOFTWARE_TEST_REPORT.xlsx`.
7. Run `npm run cleanup` to remove disposable QA records.
