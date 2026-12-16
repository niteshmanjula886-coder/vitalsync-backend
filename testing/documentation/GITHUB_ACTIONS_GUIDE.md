# GitHub Actions CI/CD Guide

Workflows are located in `.github/workflows/` inside `vitalsync-backend`:
- `smoke-tests.yml`, `backend-api-tests.yml`, `database-integration-tests.yml`, `web-selenium-tests.yml`, `security-assessment.yml` (push/PR/manual)
- `android-appium-tests.yml`, `performance-tests.yml`, `full-regression-tests.yml` (manual/scheduled)
- `consolidated-report.yml` (manual report consolidation)

## Multi-Repository Checkout
- **Backend + Testing**: `niteshmanjula886-coder/vitalsync-backend`
- **Web Frontend**: `niteshmanjula886-coder/vitalsync-web` (checked out into `web-app/` by `web-selenium-tests.yml`, `security-assessment.yml`, and `full-regression-tests.yml`)
- **Android App**: `niteshmanjula886-coder/vitalsync` (checked out into `android/` by `android-appium-tests.yml`)
- If `vitalsync-web` or `vitalsync` are private repositories, add `WEB_REPO_TOKEN` and/or `ANDROID_REPO_TOKEN` (read-only PAT) in `vitalsync-backend` GitHub Secrets.
