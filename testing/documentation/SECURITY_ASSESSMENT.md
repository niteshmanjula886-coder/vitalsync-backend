# Security Assessment Guide

- Run `npm run test:security` (`SEC-001`..`SEC-028`) and `npm run test:auth` (`AUTH-001`..`AUTH-022`).
- Checks password hashing (`password_verify`/`password_hash`), prepared statements, session cookie flags (`HttpOnly`, `SameSite`), CORS, secret scanning, `npm audit`, and Android manifest/storage security.
- Confirmed findings are separated from potential findings in `reports/security/security-assessment.json` and `DEFECT_REPORT.md`.
