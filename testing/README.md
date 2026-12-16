# VitalSync Centralized QA & SDET Automation Framework

## Architecture
- `config/`: Environment loader and safety guards (`env.js`, `mocha-setup.js`)
- `page-objects/`: Selenium Web (`web/`) and Appium Android (`android/`) Page Objects
- `tests/`: 455 unique test cases across 12 suites (`web`, `android`, `api`, `database`, `integration`, `validation`, `auth`, `security`, `performance`, `accessibility`, `reliability`, `ai`)
- `scripts/`: `setup.js`, `preflight.js`, `seed.js`, `cleanup.js`, `run-suite.js`, `run-all.js`, `run-failed.js`, `verify-coverage.js`, `generate-html-report.js`, `generate-excel-report.js`
- `reports/`: Generated Excel (`MASTER_SOFTWARE_TEST_REPORT.xlsx`), HTML (`reports/html/index.html`), JUnit (`reports/junit/test-results.xml`), JSON, screenshots, performance, and security artifacts.

## Quick Start
```bash
cd testing
npm install
npm run setup
npm run preflight
npm run seed
npm run verify:coverage
npm run test:all
npm run report
```
