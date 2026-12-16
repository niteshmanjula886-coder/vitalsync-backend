# VitalSync — System Architecture Analysis

```text
+---------------------------+        +---------------------------+
|   Android App (Kotlin)    |        |   Web App (React/Vite)    |
|  com.simats.vitalsync     |        |   http://localhost:5173   |
+-------------+-------------+        +-------------+-------------+
              | Retrofit / OkHttp                  | Axios (withCredentials)
              +------------------+-----------------+
                                 v
              +------------------------------------+
              |   PHP 8 REST API (Apache :80)      |
              |  config/db.php + auth_middleware   |
              +------------------+-----------------+
                                 | MySQLi (Prepared Statements)
                                 v
              +------------------------------------+
              |   MySQL 8 / MariaDB (:3306)        |
              |  vitalsync (38 tables)             |
              |  vitalsync_test (isolated QA DB)   |
              +------------------------------------+
```

## Data Flow
1. Clients authenticate via `/auth/login.php` or `/auth/register.php`, establishing a PHP session (`PHPSESSID`) and receiving user metadata.
2. Telemetry (Vitals, Steps, Hydration, Sleep, Activity GPS sessions, Gym workouts, IFCT/USDA Nutrition) is written to MySQL via module PHP endpoints and aggregated into `/vitals/summary.php`, `/activity/summary.php`, and `/reports/weekly_report.php`.
3. `resolveDailyStepsSnapshot()` in `config/auth_middleware.php` serves as the backend single source of truth for daily steps, distance, calories, and active minutes across Android and Web.
