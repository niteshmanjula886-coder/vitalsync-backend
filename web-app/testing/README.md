# VitalSync Web Application Testing

## 1. Local TypeScript & Production Build Verification
```powershell
npx tsc --noEmit
npm run build
```

## 2. Selenium & Accessibility Automation (`WEB-001`..`WEB-085`, `ACC-001`..`ACC-018`)
Full browser-based Selenium WebDriver + Axe-core suites are located in the centralized QA framework at:
- `..\testing\tests\web\web.test.js`
- `..\testing\tests\accessibility\accessibility.test.js`

To run them locally:
1. Ensure Apache (`:80`), MySQL (`:3306`), and Vite (`npm run dev -- --port 5173 --host`) are running.
2. Run:
```powershell
cd ..\testing
npm run test:web
npm run test:accessibility
```
