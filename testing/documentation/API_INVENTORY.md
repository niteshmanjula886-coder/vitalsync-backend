# VitalSync — API Inventory

| Endpoint | Method | Auth | Key Parameters | Purpose |
|---|---|---|---|---|
| `/check_connection.php` | GET | Public | None | Backend & MySQL health check |
| `/auth/login.php` | POST | Public | `email`, `password` | User login & session creation |
| `/auth/register.php` | POST | Public | `name`, `email`, `password`, `confirm_password` | User registration |
| `/auth/profile.php` | GET | User | `email` | Retrieve user profile |
| `/auth/health_goals.php` | GET/POST | User | `email`, `target_steps`, `target_water_ml` | Health goals |
| `/vitals/summary.php` | GET | User | `email`, `date` | Dashboard vitals & wellness summary |
| `/vitals/log_vitals.php` | POST | User | `email`, `heart_rate`, `spo2`, `systolic`, `diastolic` | Log vital readings |
| `/vitals/spo2.php` | GET/POST | User | `email`, `percentage` | SpO2 history & logging |
| `/vitals/blood_pressure.php` | GET/POST | User | `email`, `systolic`, `diastolic` | BP history & logging |
| `/hydration/hydration.php` | GET | User | `email` | Today's hydration summary |
| `/hydration/log_hydration.php` | POST | User | `email`, `amount_ml` | Log water intake |
| `/sleep/log_sleep.php` | POST | User | `email`, `duration_minutes` | Log sleep session |
| `/steps/sync_daily_steps.php` | POST | User | `email`, `step_count`, `target_steps` | Sync daily step count |
| `/activity/summary.php` | GET | User | `email` | Single source of truth activity summary |
| `/activity/tracking.php` | GET/POST | User | `email`, `activity_type`, `duration_seconds`, `distance_km` | Outdoor activity tracking |
| `/gym/exercises.php` | GET | Public | None | Exercise library |
| `/gym/save_gym_workout.php` | POST | User | `email`, `split_name`, `exercises` | Save gym workout |
| `/nutrition/foods.php` | GET | Public | `q`, `limit` | Search IFCT/USDA foods |
| `/ai/chat.php` | POST | User | `email`, `message`, `history` | AI/RAG health chat |
| `/reports/weekly_report.php` | GET | User | `email` | 7-day health report |
