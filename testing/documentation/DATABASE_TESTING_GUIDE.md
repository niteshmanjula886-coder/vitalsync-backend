# Database Testing Guide

- Connects strictly to isolated `vitalsync_test` DB via `mysql2/promise` (`utilities/db-client.js`).
- Clones schema from `vitalsync` with zero production rows via `npm run seed`.
- Run `npm run test:database` (`DB-001`..`DB-030`).
