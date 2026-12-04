# VitalSync Web Application

A responsive clinical wellness, fitness, nutrition, and AI coaching web portal built with React, TypeScript, Vite, and Tailwind CSS. The web application shares the exact same Apache/PHP backend, MySQL (`vitalsync`) database, and local Ollama RAG AI pipeline as the VitalSync Android application.

---

## 1. Project Overview

VitalSync unifies personal vital signs monitoring, outdoor GPS/activity tracking, structured gym training, dual nutrition databases (IFCT Indian foods + USDA standard foods), sleep and hydration logging, health reminders, and contextual AI coaching into a single multi-platform ecosystem.

- **Web Portal Root:** `c:\xampp\htdocs\vitalsync_background\web-app`
- **Shared PHP Backend:** `c:\xampp\htdocs\vitalsync_background`
- **Android Client Reference:** `C:\Users\SCAD LAB\AndroidStudioProjects\vitalsync`
- **Role Architecture:** Single consumer/patient account model (`users` / `user_profiles`), with domain-specialized workspaces across the web navigation shell (**Home**, **Vitals & Health**, **Activity**, **Gym & Strength**, **Nutrition**, **AI Coach**, and **Profile & Settings**).

### Key Design & Engineering Principles
- **Zero Backend Duplication:** All authentication, clinical rules, food/exercise catalogs, and AI generation remain exclusively in the existing PHP backend and MySQL database.
- **Responsive Desktop-First Adaptation:** Android single-column screens and modal flows are adapted into multi-column grids, persistent sidebar/top-bar navigation, tabular data views, interactive Recharts visualizations, and Leaflet route maps.
- **Emerald Clinical & Dark Carbon Theme:** Extracted directly from Android Material 3 color tokens (`#007D61` Emerald Clinical primary, `#5B2B82` Wellness Plum, `#27272A` Dark Carbon surfaces), supporting **Light**, **Dark**, and **System** modes.

---

## 2. Technology Stack

### Web Application (`web-app`)
| Layer | Technology / Package | Version |
|---|---|---|
| UI Framework | `react`, `react-dom` | `^19.1.0` |
| Language & Type Checking | `typescript` (`tsc -b`) | `^5.8.2` |
| Build Tool & Dev Proxy | `vite`, `@vitejs/plugin-react` | `^6.2.4` / `^4.3.4` |
| Styling | `tailwindcss`, `@tailwindcss/vite` | `^4.1.3` |
| Routing | `react-router-dom` | `^7.5.0` |
| HTTP Client | `axios` | `^1.8.4` |
| Data Visualization | `recharts` | `^3.11.3` |
| Interactive Maps | `leaflet` (`@types/leaflet`) | `^1.9.4` |
| Iconography | `lucide-react` | `^0.487.0` |
| Local Node Runtime | Node.js / npm (verified environment) | `v26.14.0` / `npm 11.21.3` |

### Shared Backend & Database
- **Web Server & Runtime:** XAMPP Apache + PHP `8.0.30`
- **Database Engine:** MySQL / MariaDB (`vitalsync` schema, `38` tables via `mysqli` in `config/db.php`)
- **AI / SLM Engine:** Local Ollama inference server (`http://127.0.0.1:11434/api/chat`) running `qwen2.5:1.5b` paired with MySQL FULLTEXT + REGEXP retrieval (`ai_knowledge_base`)

### Existing Android Client (Reference Comparison)
- **Language & UI:** Kotlin + Jetpack Compose Material 3 (`minSdk 26`, `targetSdk 37`)
- **Networking:** Retrofit + OkHttp (`180s` read timeout) + Gson (`ApiConstants.BASE_URL = http://172.23.176.95/vitalsync_background/`, emulator `10.0.2.2`)
- **Device Hardware & SDKs:** Google Play Services Location `21.3.0`, OSMDroid `6.1.20`, AndroidX Health Connect `1.1.0`, TensorFlow Lite audio model (`.tflite`), Firebase Cloud Messaging (`com.google.gms.google-services`)

---

## 3. System Architecture

Both Android and Web clients communicate over HTTP/JSON with the single Apache/PHP REST layer, ensuring real-time cross-platform data consistency inside the MySQL `vitalsync` database.

```mermaid
flowchart LR
    Web["React Web SPA\n(Vite :5173 / Apache dist)"] -->|"/vs-api -> /vitalsync_background\n(Bearer Token + JSON/SSE/Multipart)"| PHP
    Android["VitalSync Android App\n(Jetpack Compose / Retrofit)"] -->|"HTTP/JSON + Bearer Token"| PHP

    subgraph Backend["Shared Backend (c:/xampp/htdocs/vitalsync_background)"]
        PHP["PHP 8 REST Endpoints\n(config/auth_middleware.php)"]
        AI["ai/ai_service.php\n(RAG + Deterministic Fallback)"]
        Uploads["uploads/avatars/\n(Profile Media)"]
        PHP --> AI
        PHP --> Uploads
    end

    PHP -->|"mysqli"| MySQL[("MySQL: vitalsync\n(38 Tables)")]
    AI -->|"FULLTEXT / REGEXP"| MySQL
    AI -->|"POST /api/chat (SSE / JSON)"| Ollama["Local Ollama\n(qwen2.5:1.5b @ 127.0.0.1:11434)"]
```

---

## 4. Folder Structure

### Workspace Backend Overview (`c:\xampp\htdocs\vitalsync_background`)
```text
vitalsync_background/
├── activity/          # Activity goals, step goals, GPS/session tracking, workout history
├── ai/                # ai_service.php (SLM + RAG), chat.php (JSON/SSE), sessions.php, daily_insights.php
├── api/               # Namespaced endpoints (bluetooth vitals sync/pairing, user health goals, hydration trend)
├── auth/              # login, signup, reset_password, change_password, profile, health_goals, reminders, sessions
├── config/            # db.php (MySQL connection) and auth_middleware.php (CORS, Bearer user resolution)
├── gym/               # Splits, exercise library, strength workouts, gym analytics, gym nutrition trends
├── hydration/         # Daily water intake logs and hydration goals
├── nutrition/         # IFCT + USDA food catalog, custom foods, nutrition goals, daily meal logs
├── profile/           # upload_avatar.php multipart image upload handler
├── reports/           # weekly_report.php aggregated health report
├── settings/          # app_settings, permissions, notifications, devices, support, app_version, data_management
├── sleep/             # Sleep records and sleep duration goals
├── steps/             # Daily step sync endpoint
├── sync/              # Account sync status endpoint
├── uploads/           # Uploaded user avatar files served over HTTP
├── vitals/            # Summary, HR/BP/SpO2 detail & guidance, BMI, manual readings CRUD
└── web-app/           # React + TypeScript + Vite web application (this project)
```

### Web Application Structure (`web-app/src`)
```text
web-app/
├── .env / .env.example
├── index.html
├── package.json
├── vite.config.ts               # Dev proxy (/vs-api) & Rollup manualChunks optimization
└── src/
    ├── App.tsx                  # Root ErrorBoundary, ThemeProvider, AuthProvider, ToastProvider, Router
    ├── index.css                # Tailwind v4 setup + VitalSync light/dark CSS variables + reduced-motion rules
    ├── main.tsx
    ├── components/
    │   ├── ui/                  # Badge, BrandLogo, Button, Card, Dialog/ConfirmDialog, EmptyState, ErrorBanner,
    │   │                        # Input/SelectInput, Skeleton, DataTable, Toast, PageHeader, SectionHeader
    │   ├── AiMarkdownText.tsx   # Structured markdown renderer for AI responses
    │   ├── QuickLogVitalsDialog.tsx
    │   ├── UserAvatar.tsx       # Lazy avatar image with automatic initials fallback
    │   ├── WeeklyCharts.tsx     # Weekly clinical & fitness Recharts components
    │   └── WellnessGauge.tsx    # Score gauge widget
    ├── hooks/
    │   └── useBackendStatus.ts
    ├── layouts/
    │   ├── AuthLayout.tsx
    │   └── MainLayout.tsx       # Collapsible desktop sidebar, mobile drawer, notifications bell, live backend badge
    ├── pages/
    │   ├── DashboardHomePage.tsx
    │   ├── DesignSystemPage.tsx
    │   ├── auth/                # Welcome, Onboarding, Login, SignUp, ForgotPassword, ProfileSetup
    │   ├── dashboards/          # VitalsDashboard, GymDashboard, NutritionDashboard, AiDashboard, ProfileHubDashboard
    │   ├── vitals/              # HeartRate, BloodPressure, SpO2, BMI, Steps, Sleep, Hydration, ConnectedDevices
    │   ├── activity/            # StartActivity, LiveActivityTracker (Leaflet + browser geolocation), ActivityHistory
    │   ├── gym/                 # GymSplits, ExerciseLibrary, ActiveWorkout, WorkoutHistory, GymNutrition, FitnessProgress
    │   ├── nutrition/           # FoodSearch, FoodDetail, MealHistory, NutritionGoals
    │   ├── ai/                  # AiChat (streaming & history), WeeklyReport
    │   └── profile/             # PersonalInfo, HealthGoals, Reminders, NotificationsCenter, PrivacySecurity,
    │                            # AppSettings, HealthPermissions, DataManagement, HelpSupport, AboutVitalSync
    ├── routes/
    │   ├── AppRoutes.tsx        # 36 React.lazy code-split routes + Suspense fallback
    │   └── ProtectedRoute.tsx
    ├── services/
    │   ├── api.ts               # Axios instance, Bearer interceptor, 401 handler, multipart helper, media URL resolver
    │   ├── activityService.ts
    │   ├── aiService.ts
    │   ├── authService.ts
    │   ├── gymService.ts
    │   ├── nutritionService.ts
    │   ├── profileService.ts
    │   ├── settingsService.ts
    │   ├── sleepHydrationService.ts
    │   └── vitalsService.ts
    ├── store/
    │   ├── AuthContext.tsx      # Session persistence, cross-tab logout sync, 30-min inactivity auto-logout
    │   └── ThemeContext.tsx     # Light / Dark / System mode synced with backend app_settings
    ├── types/                   # Strictly typed API DTOs (auth, activity, aiProfile, common, gymNutrition, vitals)
    └── utils/                   # env.ts, chartTheme.ts, healthEvaluators.ts, helpers.ts
```

---

## 5. Android and Web Feature Comparison

Every destination defined in Android's `ScreenState` enum (`MainActivity.kt` lines 167–228) was audited against the React web application:

| Domain | Android `ScreenState` Screens | Web Route / Component | Parity Status & Adaptation Notes |
|---|---|---|---|
| **Entry & Onboarding** | `SPLASH`, `ONBOARDING`, `WELCOME` | `/onboarding`, `/welcome` | Full parity; session guard routes `/` to `/welcome` or dashboard home. |
| **Authentication** | `LOGIN`, `SIGNUP`, `FORGOT_PASSWORD`, `PROFILE_SETUP` | `/login`, `/signup`, `/forgot-password`, `/profile-setup` | Full parity with split auth layout and validation. |
| **Dashboards** | `MAIN`, `VITAL_SIGNS`, `NUTRITION_DASHBOARD` | `/`, `/vitals`, `/gym`, `/nutrition`, `/ai`, `/profile` | Full parity; expanded into 6 desktop multi-card dashboards. |
| **Vitals Monitoring** | `HEART_RATE_DETAIL`, `BLOOD_PRESSURE_DETAIL`, `SPO2_DETAIL`, `READING_REVIEW`, `ADD_READING` | `/vitals/heart-rate`, `/vitals/blood-pressure`, `/vitals/spo2`, `QuickLogVitalsDialog` | Full parity for viewing history, clinical guidance, logging, and deleting readings. Camera PPG finger scan is mobile-only; manual logging & BLE-synced data display supported. |
| **Body & Sleep** | `BMI_DETAIL`, `UPDATE_METRICS`, `BMI_RESULT`, `SLEEP_DETAIL`, `HYDRATION_DETAIL` | `/vitals/bmi`, `/vitals/sleep`, `/vitals/hydration` | Full parity; interactive water intake log/clear, sleep duration/quality logging, and real-time BMI calculator + goal tracking. Background `AudioRecord` snore/cough ML capture is Android-only. |
| **Steps & Activity** | `STEP_COUNT_DETAIL`, `EDIT_STEP_GOAL`, `ACTIVITY_DETAIL`, `START_ACTIVITY`, `WALKING_TRACKING`, `RUNNING_TRACKING`, `CYCLING_TRACKING`, `WORKOUT_TRACKING`, `VIEW_HISTORY` | `/vitals/steps`, `/activity/start`, `/activity/track/:type`, `/activity/history` | Full parity for step sync, daily goal editing, live Leaflet GPS map + stopwatch tracker (browser Geolocation API), manual workout entry, and history deletion/clear. Always-on background hardware pedometer (`TYPE_STEP_COUNTER`) is Android-only. |
| **Devices** | `CONNECTED_DEVICES` | `/vitals/devices` | Paired device management, telemetry analytics sync, and battery/connection updates supported via API. Live native BLE GATT scanning (`BluetoothLeScanner`) requires the Android client. |
| **Gym & Strength** | `GYM_SPLIT_SELECT`, `EXERCISE_LIBRARY`, `CREATE_CUSTOM_EXERCISE`, `ACTIVE_WORKOUT`, `WORKOUT_HISTORY`, `FITNESS_PROGRESS` | `/gym/splits`, `/gym/exercises` (with modal), `/gym/active-workout`, `/gym/history`, `/gym/progress`, `/gym/nutrition` | Full parity; custom exercise creation in modal, interactive multi-set workout builder, rest timer, volume analytics, and macro tracking. |
| **Nutrition** | `FOOD_SEARCH`, `CREATE_CUSTOM_FOOD`, `FOOD_DETAILS`, `DAILY_MEAL_HISTORY`, `NUTRITION_SETTINGS` | `/nutrition/search` (with custom food dialog), `/nutrition/foods/:id`, `/nutrition/history`, `/nutrition/goals` | Full parity across IFCT & USDA databases, live portion multiplier, debounced search with stale-request guards, and macro goal updates. |
| **AI Coach & Reports** | `AI_CHAT`, `AI_CHAT_HISTORY`, `WEEKLY_REPORT` | `/ai`, `/ai/chat`, `/reports/weekly` | Full parity + enhanced desktop split pane combining session history drawer and SSE streaming markdown chat. |
| **Profile & Settings** | `PERSONAL_INFORMATION`, `HEALTH_GOALS`, `REMINDERS`, `ADD_REMINDER`, `NOTIFICATIONS`, `PRIVACY_SECURITY`, `LOGIN_SESSIONS`, `PRIVACY_POLICY`, `SETTINGS`, `CHANGE_PASSWORD`, `PASSWORD_CHANGED_SUCCESS`, `HEALTH_PERMISSIONS`, `DATA_MANAGEMENT`, `ABOUT_VITALSINC`, `VERSION`, `HELP_SUPPORT` | `/profile/personal-info`, `/profile/health-goals`, `/profile/reminders`, `/profile/notifications`, `/profile/privacy`, `/profile/settings`, `/profile/permissions`, `/profile/data-management`, `/profile/support`, `/profile/about` | Full parity across avatar upload, goals, reminders CRUD, notifications inbox, active session sign-out, password changes, JSON export, account sync check, privacy disclosures, support tickets, and design token viewer (`/design-system`). Native FCM tray push relies on Android; web displays server notifications in-app. |

---

## 6. API Integration Documentation

### Core HTTP Architecture (`src/services/api.ts`)
- **Base URL Resolution (`src/utils/env.ts`):** Uses `VITE_API_PROXY_PREFIX` (`/vs-api`) when `VITE_USE_PROXY` is not `'false'`, forwarding requests through Vite to `VITE_API_BASE_URL` (`http://localhost/vitalsync_background`).
- **Authentication Header:** Request interceptor reads `vitalsync_web_session` from `localStorage` and injects `Authorization: Bearer <userId>` (or email fallback), matching `config/auth_middleware.php`'s `resolveUserIdOrDie()`.
- **Timeout:** `180000 ms` (`180s`), matching Android OkHttp configuration to accommodate local Ollama LLM cold-starts.
- **Session Expiry (`401`):** Non-credential endpoints returning HTTP `401` dispatch `vitalsync:session-expired` (`SESSION_EXPIRED_EVENT`), clearing local session state in `AuthContext` and showing a warning toast.
- **File Uploads (`postMultipart`):** Deletes the JSON `Content-Type` header on `FormData` payloads so the browser generates multipart boundaries cleanly; `resolveMediaUrl()` maps PHP-emitted relative/LAN media URLs onto the active proxy or backend host.

### Modular Service Endpoints

| Service File | Endpoints Consumed |
|---|---|
| `authService.ts` | `/auth/login.php`, `/auth/signup.php`, `/auth/reset_password.php`, `/auth/change_password.php`, `/auth/profile.php`, `/auth/health_goals.php`, `/api/user/update_health_goals.php`, `/settings/app_settings.php`, `/vitals/summary.php` |
| `vitalsService.ts` | `/vitals/summary.php`, `/vitals/heart_rate.php`, `/vitals/blood_pressure.php`, `/vitals/spo2.php`, `/vitals/bmi.php`, `/vitals/readings.php`, `/vitals/log_vitals.php`, `/vitals/get_hr_details.php`, `/vitals/get_spo2_details.php`, `/vitals/get_bp_details.php`, `/api/bluetooth/get_vital_analytics.php`, `/api/bluetooth/sync_vitals.php`, `/settings/devices.php`, `/api/bluetooth/pair_device.php`, `/api/bluetooth/update_status.php` |
| `sleepHydrationService.ts` | `/sleep/sleep.php`, `/hydration/hydration.php`, `/api/hydration/get_weekly_history.php` |
| `activityService.ts` | `/activity/summary.php`, `/activity/step_goal.php`, `/steps/sync_daily_steps.php`, `/activity/tracking.php`, `/activity/save_workout_session.php`, `/activity/history.php`, `/activity/delete_session.php`, `/activity/clear_history.php` |
| `gymService.ts` | `/gym/splits.php`, `/gym/exercises.php`, `/gym/sessions.php`, `/gym/progress.php`, `/gym/get_gym_workouts.php`, `/gym/save_gym_workout.php`, `/gym/delete_gym_workout.php`, `/gym/get_gym_analytics.php`, `/gym/get_gym_nutrition.php`, `/gym/analyze_and_log_nutrition.php`, `/gym/delete_gym_nutrition.php`, `/gym/get_weekly_nutrition_trend.php` |
| `nutritionService.ts` | `/nutrition/foods.php`, `/nutrition/goals.php`, `/nutrition/meals.php` |
| `aiService.ts` | `/ai/sessions.php`, `/ai/chat.php`, `/ai/chat.php?stream=1`, `/ai/daily_insights.php`, `/ai/get_ai_insights.php`, `/reports/weekly_report.php`, `/ai/get_weekly_trends.php` |
| `profileService.ts` | `/auth/profile.php`, `/profile/upload_avatar.php`, `/auth/health_goals.php`, `/api/user/update_health_goals.php`, `/sync/account_sync.php` |
| `settingsService.ts` | `/settings/app_settings.php`, `/settings/permissions.php`, `/auth/reminders.php`, `/settings/notifications.php`, `/auth/login_sessions.php`, `/settings/support.php`, `/settings/app_version.php`, `/settings/data_management.php` |
| `api.ts` (health check) | `/check_connection.php` |

---

## 7. Database Integration Overview

The web application reads and writes zero local shadow databases; every transaction operates directly on the shared **`vitalsync`** MySQL schema (`localhost`, user `root` configured in `config/db.php`, containing **38 tables**):

- **Identity & Settings:** `users`, `user_profiles`, `user_health_goals`, `user_app_settings`, `health_permissions`, `login_sessions`, `password_resets`, `reminders`, `notifications`, `support_tickets`, `user_devices`, `connected_devices`
- **Vitals, Sleep & Hydration:** `vitals_readings`, `vitals_logs`, `sleep_records`, `sleep_logs`, `sleep_goals`, `hydration_logs`, `hydration_goals`
- **Steps & Activity Tracking:** `steps_logs`, `activity_goals`, `activity_sessions`, `workouts`, `workout_sessions`, `workout_session_exercises`, `workout_exercise_sets`
- **Gym Strength & Nutrition:** `exercises`, `gym_workouts`, `gym_workout_sets`, `gym_nutrition_logs`, `food_items`, `meal_entries`, `nutrition_goals`
- **AI & Reporting:** `ai_chat_sessions`, `ai_chat_messages`, `ai_daily_insights`, `ai_knowledge_base`, `weekly_health_reports`

---

## 8. AI, SLM, and RAG Integration Details

The AI Coach (`AiDashboardPage.tsx`, `AiChatPage.tsx`, `WeeklyReportPage.tsx`) consumes the backend AI pipeline defined in `ai/ai_service.php` with zero frontend API keys or duplicate prompts:

1. **User Context Hydration:** On chat submission (`POST /ai/chat.php`), `ai/ai_service.php` loads the user's latest profile (height, weight, age, gender, activity level, primary goal, calorie/step/water/sleep targets), recent BP/HR/SpO2 readings, today's hydration/meals/steps, and recent workouts/chat messages.
2. **RAG Knowledge Retrieval (`ai_knowledge_base`):**
   - Queries the `9` curated clinical/fitness documents inside `ai_knowledge_base` using MySQL `MATCH(keywords, content) AGAINST(? IN NATURAL LANGUAGE MODE)` with relevance threshold `>= 0.08`, plus a stop-word-filtered `REGEXP` fallback for domain terms (`sleep`, `diet`, `protein`, `workout`, `hydration`, `bmi`, `cholesterol`, etc.).
   - Top matching document titles and summaries are returned cleanly in response metadata (e.g., `rag_sources`) and displayed in the web UI.
3. **Small Language Model Inference:**
   - Prompts are dispatched locally to Ollama (`http://127.0.0.1:11434/api/chat`) using **`qwen2.5:1.5b`**.
   - Supports both standard JSON requests and real-time Server-Sent Events streaming via `fetch('/vs-api/ai/chat.php?stream=1')` (`aiService.streamMessage()`), handling AbortController cancellation and deterministic offline clinical fallback generation inside PHP if Ollama is unavailable.
4. **Daily Insights & Weekly Health Reports:** `ai/daily_insights.php`, `ai/get_ai_insights.php`, `reports/weekly_report.php`, and `ai/get_weekly_trends.php` render personalized daily recommendations and multi-metric 7-day trend reports.

---

## 9. Installation and Execution Instructions

### Prerequisites
1. **XAMPP** installed with **Apache** and **MySQL** running (`c:\xampp\htdocs\vitalsync_background` served at `http://localhost/vitalsync_background` with database `vitalsync` imported).
2. **Node.js** (`>= 20.x` recommended; verified on `v26.14.0`) and **npm**.
3. **Ollama** (optional, required for live SLM responses rather than PHP deterministic fallback): running locally at `http://127.0.0.1:11434` with model `qwen2.5:1.5b` pulled (`ollama pull qwen2.5:1.5b`).

### Setup & Local Development
```powershell
cd c:\xampp\htdocs\vitalsync_background\web-app
copy .env.example .env
npm install
npm run dev
```

- Web URL: `http://localhost:5173/`
- Proxied Backend Health Check: `http://localhost:5173/vs-api/check_connection.php`

---

## 10. Environment Variable Configuration

Configured in `web-app/.env` (template in `web-app/.env.example`):

| Variable | Default Value | Purpose |
|---|---|---|
| `VITE_API_BASE_URL` | `http://localhost/vitalsync_background` | Target origin for Vite dev proxy (when `VITE_USE_PROXY=true`) or direct axios calls (when `VITE_USE_PROXY=false`). |
| `VITE_API_PROXY_PREFIX` | `/vs-api` | Local path prefix rewritten by Vite to `VITE_API_BASE_URL` during development to avoid mixed-origin CORS issues. |
| `VITE_USE_PROXY` | `true` | Set to `true` in Vite dev (or if a reverse proxy serves `/vs-api`); set to `false` when deploying static `dist/` directly alongside Apache pointing at `VITE_API_BASE_URL`. |
| `VITE_APP_NAME` | `VitalSync` | Display branding label exposed via `ENV.APP_NAME`. |

> Security Note: Only `VITE_*` public endpoint configuration variables are stored here. Database credentials (`config/db.php`) and Ollama host configuration remain strictly server-side in PHP.

---

## 11. Production Deployment Instructions

### 1. Build Static Bundle
When deploying behind Apache directly without Vite's `/vs-api` proxy (for example at `http://your-host/vitalsync/`), update `.env` (`VITE_USE_PROXY=false` and `VITE_API_BASE_URL=http://your-host/vitalsync_background`), or configure an Apache `ProxyPass` for `/vs-api`, then build:

```powershell
cd c:\xampp\htdocs\vitalsync_background\web-app
npm run build
```

This runs strict TypeScript project checks (`tsc -b`) followed by Vite bundling into `web-app/dist/`.

### 2. Apache SPA Rewrite Configuration
Because `BrowserRouter` handles 36 client routes (`/vitals/heart-rate`, `/gym/active-workout`, etc.), serve `dist/` with an `.htaccess` fallback to `index.html`:

```apache
<IfModule mod_rewrite.c>
  RewriteEngine On
  RewriteBase /
  RewriteRule ^index\.html$ - [L]
  RewriteCond %{REQUEST_FILENAME} !-f
  RewriteCond %{REQUEST_FILENAME} !-d
  RewriteRule . /index.html [L]
</IfModule>
```

The PHP backend (`config/auth_middleware.php`) already emits `Access-Control-Allow-Origin: *` and allows `GET, POST, PUT, DELETE, OPTIONS` with `Content-Type, Authorization, X-Requested-With`.

---

## 12. Testing and Verification Report

### Directly Verified Checks
| Check Category | Verification Executed | Observed Result |
|---|---|---|
| **TypeScript & Production Bundle** | `npm.cmd run build` (`tsc -b && vite build`) after final code & file cleanup | Exited `0` in `4.66s`; `2374` modules transformed; **0** TypeScript or build errors; **0** >500 kB chunk warnings. |
| **Code Splitting Metrics** | Inspected `vite build` output (`AppRoutes.tsx` lazy loading + `vite.config.ts` `manualChunks`) | Initial `index-*.js` entry bundle reduced from `1,350.70 kB` to **`314.33 kB` (`101.14 kB` gzip)** across `36` lazy-loaded page chunks (`1.41 – 14.52 kB`). |
| **Live Dev Server & Backend Health** | `http://localhost:5173/` and `http://localhost:5173/vs-api/check_connection.php` | SPA returned `HTTP 200`; `/vs-api/check_connection.php` returned JSON `status=online`. |
| **Static Link & Placeholder Audit** | Regex scans across `web-app/src` routes, `<Link>`/`navigate()` calls, and legacy components | **0** dead internal route targets; **0** `TODO`/`FIXME`/mock handlers; removed 5 unused initial scaffolding files (`Cards.tsx`, `QuickLogVitalsModal.tsx`, `StatusCard.tsx`, `WeeklyMealTrendChart.tsx`, `SetupHomePage.tsx`) and unused `@tanstack/react-query`. |
| **Cross-Platform API & AI Contract Checks** | Executed ephemeral test-user HTTP roundtrips comparing Vite proxy paths (`/vs-api/*`) and Android `ApiConstants.BASE_URL` (`http://172.23.176.95/vitalsync_background/*`) against live Apache/MySQL (`vitalsync`), then cleaned up temporary accounts | Verified Signup/Login, Vitals logging -> Summary, Hydration log/read, IFCT meal log/read, Gym workout save/read, Profile/BMI update -> Web read, Step goal sync, Reminders CRUD (fixed singular `reminder` return typing in `settingsService.ts`), Multipart avatar upload & HTTP `200` proxy fetch, and AI Chat + MySQL RAG (`qwen2.5:1.5b`) session continuity. Real user records were untouched. |
| **Performance & Security Review** | Static + architectural code audit across stores, services, layouts, and dialogs | Added cross-tab `storage` logout sync, 30-min inactivity logout, `useDeferredValue` exercise filtering, `requestSeqRef` stale-search guard in `FoodSearchPage`, decoupled trend clicks in `GymNutritionPage`, `Toast` timeout cleanup, `Dialog` scroll lock + `Escape` handling, skip-to-content link, and `UserAvatar` lazy fallback. |

### Verification Scope Boundary
- Automated headless browser DOM clicking (`chrome_devtools` MCP) and attached Android physical device/emulator UI driving (`adb devices` empty) were **not** available in this environment. Accordingly, UI rendering verification relies on strict TypeScript compilation, Vite production bundling, `HTTP 200` SPA delivery, and live HTTP API/database integration tests rather than automated end-to-end browser click suites. Manual walkthrough across desktop and mobile viewports is recommended prior to formal live demo.

---

## 13. Known Limitations

1. **Browser vs. Mobile Hardware Sensors:**
   - **Always-on Background Pedometer (`TYPE_STEP_COUNTER`)**, **Overnight Audio Sleep/Snore Capture (`AudioRecord` + `.tflite`)**, **Live BLE GATT Discovery (`BluetoothLeScanner`)**, and **Firebase Push Tray Alerts (`FCM`)** depend on Android native hardware APIs unavailable to standard web browsers. The web app preserves full API compatibility for manually logged vitals/sleep/steps, paired device telemetry display, geolocation-supported outdoor tracking, and in-app notifications.
2. **Backend Legacy Auth & Single Role Scope:**
   - Without altering backend contracts, `config/auth_middleware.php` resolves identity from numeric user ID / email Bearer tokens rather than rotating JWTs. Multi-role RBAC (e.g., separate Clinician/Admin portals) does not exist in the `vitalsync` PHP/MySQL schema and was intentionally not fabricated.
3. **Interactive GPS Tracking Requires HTTPS or Localhost:**
   - Browser `navigator.geolocation` inside `LiveActivityTrackerPage` works on `http://localhost:5173`, but LAN IP access in production requires serving the SPA over **HTTPS**; manual session entry in `/activity/start` provides a reliable fallback on HTTP origins.
4. **Ollama Availability for Live AI Generation:**
   - Real-time SLM coaching (`qwen2.5:1.5b`) requires Ollama running locally on port `11434`. If stopped, `ai/ai_service.php` automatically degrades to its deterministic clinical rule fallback without crashing the web interface.
