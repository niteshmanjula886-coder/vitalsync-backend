# Performance Testing Guide

- Uses `autocannon` with bounded concurrency (`1..5` connections, `2s` duration per scenario) against `http://localhost/vitalsync_background`.
- Run `npm run test:performance` (`PERF-001`..`PERF-016`).
- Metrics (`RPS`, `Avg`, `Min`, `Max`, `P50`, `P95`, `P99`, `Error %`) are saved in `reports/performance/performance-metrics.json`.
