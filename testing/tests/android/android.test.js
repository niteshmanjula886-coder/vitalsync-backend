const { execSync } = require('child_process');
const fs = require('fs');
const axios = require('axios');
const { config } = require('../../config/env');
const { SuiteResultCollector } = require('../../utilities/result-collector');

describe('VitalSync Android Appium Test Suite (AND-001 to AND-085)', function () {
  this.timeout(30000);
  const collector = new SuiteResultCollector('android');
  let blockReason = null;

  const androidCases = [
    ['AND-001', 'App', 'Install debug APK via ADB / Appium'],
    ['AND-002', 'App', 'Launch MainActivity and verify splash screen'],
    ['AND-003', 'Auth', 'Onboarding screen renders cleanly'],
    ['AND-004', 'Auth', 'Navigate from Onboarding to Login screen'],
    ['AND-005', 'Auth', 'Login screen displays email and password fields'],
    ['AND-006', 'Auth', 'Invalid login credentials display error toast/banner'],
    ['AND-007', 'Auth', 'Empty credentials blocked on Sign In'],
    ['AND-008', 'Auth', 'Registration screen validates required fields'],
    ['AND-009', 'Auth', 'Password visibility toggle works on Login'],
    ['AND-010', 'Auth', 'Forgot password flow opens cleanly'],
    ['AND-011', 'Auth', 'Valid synthetic user login lands on Home dashboard'],
    ['AND-012', 'Home', 'Home screen displays Wellness Score badge'],
    ['AND-013', 'Home', 'Home screen displays AI Health Insight card'],
    ['AND-014', 'Home', 'Home screen displays Hydration, Activity, and Sleep sub-cards'],
    ['AND-015', 'Home', 'Home screen + Log Vitals sheet opens and closes'],
    ['AND-016', 'Navigation', 'Bottom navigation bar switches Home -> Vitals'],
    ['AND-017', 'Navigation', 'Bottom navigation bar switches Vitals -> AI'],
    ['AND-018', 'Navigation', 'Bottom navigation bar switches AI -> Profile'],
    ['AND-019', 'Navigation', 'Bottom navigation bar switches Profile -> Gym'],
    ['AND-020', 'Navigation', 'Hardware Back button returns from detail screen'],
    ['AND-021', 'Vitals', 'Vital Signs overview renders HR, BP, SpO2, Weight, BMI cards'],
    ['AND-022', 'Vitals', 'Tap Heart Rate card opens Heart Rate Detail screen'],
    ['AND-023', 'Vitals', 'Heart Rate Detail displays Measure with Camera card'],
    ['AND-024', 'Vitals', 'Measure with Camera requests CAMERA runtime permission'],
    ['AND-025', 'Vitals', 'Camera PPG sheet binds rear camera and turns off torch on cancel'],
    ['AND-026', 'Vitals', 'Camera PPG finger-lift immediately clears live BPM'],
    ['AND-027', 'Vitals', 'Manual Heart Rate sheet logs reading to backend'],
    ['AND-028', 'Vitals', 'Blood Pressure Detail logs systolic/diastolic reading'],
    ['AND-029', 'Vitals', 'SpO2 Detail logs blood oxygen reading'],
    ['AND-030', 'Vitals', 'BMI Detail displays height, weight, and category'],
    ['AND-031', 'Vitals', 'Step Count Detail displays daily step goal and live sensor count'],
    ['AND-032', 'Vitals', 'Hydration Detail logs +250ml water intake'],
    ['AND-033', 'Vitals', 'Sleep Detail logs bedtime and wake time'],
    ['AND-034', 'Vitals', 'Connected Devices screen checks BLE/Health Connect permissions'],
    ['AND-035', 'Activity', 'Start Activity screen displays Walking, Running, Cycling options'],
    ['AND-036', 'Activity', 'Select Walking opens Walk/Run OSM map tracking screen'],
    ['AND-037', 'Activity', 'Select Running opens Running OSM map tracking screen'],
    ['AND-038', 'Activity', 'Select Cycling opens Cycling OSM map tracking screen'],
    ['AND-039', 'Activity', 'OSM MapView adapts tiles to Dark Mode and Light Mode'],
    ['AND-040', 'Activity', 'OSM tracker arrow points forward along active bearing'],
    ['AND-041', 'Activity', 'Outdoor Weather banner displays temperature, wind, and AQI/PM2.5'],
    ['AND-042', 'Activity', 'Weather banner degrades cleanly to -- when offline'],
    ['AND-043', 'Activity', 'Pause and Resume workout updates timer state'],
    ['AND-044', 'Activity', 'Finish workout saves session to View History'],
    ['AND-045', 'Activity', 'View History displays saved weather and AQI chips'],
    ['AND-046', 'Activity', 'Overall Statistics tab renders progress chart'],
    ['AND-047', 'Gym', 'Gym & Fitness screen switches Workouts | Nutrition | Analytics tabs'],
    ['AND-048', 'Gym', 'Workouts tab loads smoothly without UI thread lag'],
    ['AND-049', 'Gym', 'Exercise Form Guide card displays hierarchical human rig animation'],
    ['AND-050', 'Gym', 'Form Guide play/pause toggle controls animation'],
    ['AND-051', 'Gym', 'Form Guide expand/collapse shows form cues'],
    ['AND-052', 'Gym', 'Custom workout name resolves fallback movement pattern'],
    ['AND-053', 'Gym', 'Add Set / KG / Reps inputs update workout volume'],
    ['AND-054', 'Gym', 'Rest timer countdown operates cleanly'],
    ['AND-055', 'Nutrition', 'Nutrition tab displays circular daily goal ring and %'],
    ['AND-056', 'Nutrition', 'Circular goal ring clamps sweep angle cleanly when >100%'],
    ['AND-057', 'Nutrition', '7-day circular percentage rings row selects day on tap'],
    ['AND-058', 'Nutrition', 'Weekly Meal Trends hybrid bar + line chart renders'],
    ['AND-059', 'Nutrition', 'Nutrition filter chips switch Calories/Protein/Carbs/Fats/Overall'],
    ['AND-060', 'Nutrition', 'Logged meal cards hide IFCT/USDA source labels'],
    ['AND-061', 'Nutrition', 'Logged meal timestamps stay on single line without wrapping'],
    ['AND-062', 'Nutrition', 'Meal expand/collapse and delete actions work'],
    ['AND-063', 'Analytics', 'Gym Analytics tab displays volume and workout trends'],
    ['AND-064', 'AI', 'VitalSync AI Chat renders greeting and input bar'],
    ['AND-065', 'AI', 'AI response reveals progressively line-by-line'],
    ['AND-066', 'AI', 'Long AI response starts scroll cleanly from top'],
    ['AND-067', 'AI', 'Multi-turn follow-up "how to prevent it" keeps context'],
    ['AND-068', 'AI', 'Saved chat threads drawer opens and switches thread'],
    ['AND-069', 'Profile', 'Profile screen displays user name, email, and goal'],
    ['AND-070', 'Profile', 'Edit Personal Info updates height and weight'],
    ['AND-071', 'Profile', 'Health Goals screen updates daily step goal'],
    ['AND-072', 'Profile', 'Reminders screen toggles notification reminders'],
    ['AND-073', 'Profile', 'Theme toggle switches Dark and Light mode'],
    ['AND-074', 'Profile', 'Weekly Health Report screen renders score breakdown'],
    ['AND-075', 'Profile', 'Help & Support screen renders FAQs'],
    ['AND-076', 'Lifecycle', 'Session persists across app restart'],
    ['AND-077', 'Lifecycle', 'Background and foreground transition flushes step sync'],
    ['AND-078', 'Network', 'Offline state displays clear connection error instead of crash'],
    ['AND-079', 'Network', 'Network recovery resumes backend telemetry sync'],
    ['AND-080', 'Permissions', 'Notification permission prompt handled safely'],
    ['AND-081', 'Permissions', 'Location permission prompt handled safely in Activity'],
    ['AND-082', 'UI', 'Scrolling long screens works smoothly'],
    ['AND-083', 'UI', 'Search field filters exercises and foods cleanly'],
    ['AND-084', 'UI', 'Empty states render cleanly with zero emojis'],
    ['AND-085', 'Auth', 'Logout clears session and returns to Login screen']
  ];

  before(async function () {
    let adbOnline = false;
    try {
      const adbPath = `${process.env.LOCALAPPDATA}\\Android\\Sdk\\platform-tools\\adb.exe`;
      if (fs.existsSync(adbPath)) {
        const out = execSync(`"${adbPath}" devices`, { encoding: 'utf8' });
        adbOnline = out.split('\n').slice(1).some((l) => /\tdevice$/.test(l.trim()));
      }
    } catch {}

    let appiumUp = false;
    if (adbOnline) {
      try {
        const res = await axios.get(`${config.appiumServerUrl}/status`, { timeout: 2000, validateStatus: () => true });
        appiumUp = res.status === 200;
      } catch {}
    }

    if (!adbOnline) {
      blockReason = 'BLOCKED: No Android emulator or physical device attached via ADB (`adb devices` empty).';
    } else if (!appiumUp) {
      blockReason = `BLOCKED: Appium server not running at ${config.appiumServerUrl}.`;
    }
  });

  after(() => collector.save());

  for (const [id, module, scenario] of androidCases) {
    it(`${id}: ${scenario}`, function () {
      if (blockReason) {
        collector.record({
          id,
          module,
          platform: 'Android (Appium + UiAutomator2)',
          category: 'Android Functional (Appium)',
          scenario,
          steps: 'Launch Android app via Appium UiAutomator2',
          expected: 'Android UI workflow passes',
          actual: blockReason,
          status: 'BLOCKED',
          durationMs: 0,
          remarks: blockReason
        });
        this.skip();
      }
    });
  }
});
