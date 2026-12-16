# VitalSync — Master Test Plan

## Scope & Strategy
- **Minimum Target**: 400+ unique test cases across 12 categories (455 implemented).
- **Web Automation**: Selenium WebDriver + Mocha + Page Object Model (`WEB-001`..`WEB-085`, `ACC-001`..`ACC-018`).
- **Android Automation**: Appium UiAutomator2 + WebdriverIO (`AND-001`..`AND-085`; executes when ADB device/emulator + Appium are present, marks `BLOCKED` otherwise).
- **Backend API, DB, Integration, Auth, Validation, Reliability, AI**: Axios + Mocha + MySQL2 against isolated `vitalsync_test` & synthetic QA user (`qa.autotest@vitalsync.test`).
- **Security & Performance**: Static + dependency audit (`SEC-001`..`SEC-028`) and bounded Autocannon load tests (`PERF-001`..`PERF-016`).
