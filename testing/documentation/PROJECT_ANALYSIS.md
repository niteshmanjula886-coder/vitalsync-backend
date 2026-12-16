# VitalSync — Complete Project Analysis

## 1. Workspace Structure
- **Android Application**: `C:\Users\SCAD LAB\AndroidStudioProjects\vitalsync` (`com.simats.vitalsync`, `.MainActivity`, Kotlin + Jetpack Compose, Gradle `compileSdk = 37`, `minSdk = 26`, `targetSdk = 37`).
- **Web Application**: `c:\xampp\htdocs\vitalsync_background\web-app` (React 19, TypeScript, Vite `6.x`, Tailwind CSS, React Router, Axios).
- **PHP Backend API**: `c:\xampp\htdocs\vitalsync_background` (PHP 8+ under XAMPP Apache `:80`, modular folders: `auth/`, `vitals/`, `hydration/`, `sleep/`, `steps/`, `activity/`, `gym/`, `nutrition/`, `reports/`, `settings/`, `ai/`, `bluetooth/`, `sync/`).
- **Database**: MySQL `3306` (`vitalsync` schema with 38 tables; isolated `vitalsync_test` schema cloned for automated testing).
- **Centralized Testing Framework**: `c:\xampp\htdocs\vitalsync_background\testing` (Node.js + Mocha + Chai + Selenium WebDriver + Appium/WebdriverIO + Axios + MySQL2 + Autocannon + Axe-core + ExcelJS).

## 2. User Roles & Authentication
- Single consumer member role (`member`), authenticated via email/password (`password_hash` / `password_verify`) and PHP session cookies (`PHPSESSID` configured in `config/session_bootstrap.php`) plus email/user_id resolution in `config/auth_middleware.php`.

## 3. Third-Party & On-Device Integrations
- **OpenStreetMap (`osmdroid` / Leaflet)** for outdoor route mapping.
- **Open-Meteo Weather & Air Quality APIs** (`api.open-meteo.com`, `air-quality-api.open-meteo.com`, zero API key).
- **CameraX PPG** (`camera-core`, `camera-camera2`, `camera-lifecycle`, `camera-view`) for on-device rear-camera heart-rate spot-checks.
- **Health Connect & BLE** for wearable telemetry.
- **Local AI / SLM / RAG** (`ai/ai_service.php`, `ai/chat.php`, `ai/Modelfile` with Ollama fallback + MySQL FULLTEXT/REGEXP clinical KB).
