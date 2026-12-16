# VitalSync — Requirements Traceability Matrix (RTM)

| Requirement Area | Test IDs | Verification Method |
|---|---|---|
| User Auth & Session Management | `AUTH-001`..`AUTH-022`, `WEB-001`..`WEB-012`, `AND-003`..`AND-011` | API + Selenium + Appium |
| Vitals & Camera PPG | `API-002`..`API-011`, `API-049`..`API-052`, `WEB-017`..`WEB-021`, `AND-021`..`AND-030` | API + Selenium + Appium + JVM Unit Tests |
| Steps, Hydration & Sleep Sync | `API-012`..`API-016`, `INT-005`..`INT-009`, `REL-005`, `DB-022`..`DB-029` | API + MySQL + Integration |
| Outdoor Activity, Maps & Weather | `API-016`..`API-019`, `WEB-026`..`WEB-030`, `AND-035`..`AND-046` | API + Selenium + Appium |
| Gym & IFCT/USDA Nutrition | `API-020`..`API-030`, `VAL-021`..`VAL-024`, `WEB-031`..`WEB-041`, `AND-047`..`AND-063` | API + Selenium + Appium |
| AI, SLM & RAG | `AI-001`..`AI-020`, `WEB-042`..`WEB-043`, `WEB-079`..`WEB-080`, `AND-064`..`AND-068` | Deterministic AI/RAG + Selenium + Appium |
| Security, Performance, Accessibility | `SEC-001`..`SEC-028`, `PERF-001`..`PERF-016`, `ACC-001`..`ACC-018` | Static/Audit + Autocannon + Axe-core |
