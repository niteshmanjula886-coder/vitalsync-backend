# VitalSync — Feature Inventory

| Module | Web Routes | Android Screens | Backend Modules |
|---|---|---|---|
| Authentication | `/onboarding`, `/login`, `/signup`, `/forgot-password` | Onboarding, Login, SignUp, ForgotPassword | `auth/` |
| Dashboard & Wellness | `/` | Home Screen | `vitals/summary.php`, `ai/daily_insights.php` |
| Vitals & Camera PPG | `/vitals`, `/vitals/heart-rate`, `/vitals/blood-pressure`, `/vitals/spo2`, `/vitals/bmi` | VitalSignsScreen, HeartRateDetailScreen (+ CameraPpgSheet), BpDetail, Spo2Detail, BmiDetail | `vitals/` |
| Steps, Hydration, Sleep | `/vitals/steps`, `/vitals/hydration`, `/vitals/sleep` | StepCountDetail, HydrationDetail, SleepDetail | `steps/`, `hydration/`, `sleep/` |
| Outdoor Activity & Weather | `/activity/start`, `/activity/track/:type`, `/activity/history` | StartActivity, WalkRunTracking, CyclingTracking, ViewHistory | `activity/` |
| Gym & Nutrition | `/gym`, `/gym/splits`, `/gym/exercises`, `/nutrition`, `/nutrition/search` | GymScreen (Workouts, Nutrition, Analytics) | `gym/`, `nutrition/` |
| AI Assistant & Reports | `/ai`, `/ai/chat`, `/reports/weekly` | AiInsights, AiChat, WeeklyReport | `ai/`, `reports/` |
| Profile & Settings | `/profile`, `/profile/*` | Profile, HealthGoals, Reminders, Settings, Support | `auth/`, `settings/`, `profile/` |
