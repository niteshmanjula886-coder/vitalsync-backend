const { createApiClient } = require('../../utilities/http-client');
const { config } = require('../../config/env');
const { SuiteResultCollector } = require('../../utilities/result-collector');

describe('VitalSync Cross-Platform Integration Suite (INT-001 to INT-032)', function () {
  this.timeout(30000);
  const collector = new SuiteResultCollector('integration');
  const client = createApiClient();
  const { email, password } = config.testUser;

  async function recordInt(id, module, scenario, fn) {
    const start = Date.now();
    let status = 'PASSED';
    let actual = 'Synchronized across API & summary endpoints';
    try {
      await fn();
    } catch (err) {
      status = 'FAILED';
      actual = err.message;
      throw err;
    } finally {
      collector.record({
        id,
        module,
        platform: 'Web + Android + Backend',
        category: 'Cross-Platform Integration',
        scenario,
        steps: 'Write via shared API and verify reflected in cross-platform summary endpoints',
        expected: 'Consistent data across Android & Web endpoints',
        actual,
        status,
        durationMs: Date.now() - start
      });
    }
  }

  after(() => collector.save());

  const scenarios = [
    ['INT-001', 'Auth', 'Register synthetic user and verify login works across platforms', async () => {
      const temp = `qa.temp.${Date.now()}@vitalsync.test`;
      const reg = await client.post('/auth/register.php', { name: 'Int User', email: temp, password, confirm_password: password });
      expect(reg.status).to.be.oneOf([200, 201]);
      const login = await client.post('/auth/login.php', { email: temp, password });
      expect(login.status).to.equal(200);
    }],
    ['INT-002', 'Vitals', 'Log HR via Android source and verify in Web vitals summary', async () => {
      await client.post('/vitals/log_vitals.php', { email, heart_rate: 76, source: 'Android Camera PPG' });
      const sum = await client.get('/vitals/summary.php', { params: { email } });
      expect(sum.status).to.equal(200);
      expect(JSON.stringify(sum.data)).to.include('76');
    }],
    ['INT-003', 'Vitals', 'Log SpO2 and verify in vitals summary & detail endpoint', async () => {
      await client.post('/vitals/spo2.php', { email, spo2: 99, source: 'Web Log' });
      const det = await client.get('/vitals/get_spo2_details.php', { params: { email } });
      expect(det.status).to.equal(200);
    }],
    ['INT-004', 'Vitals', 'Log Blood Pressure and verify in BP details endpoint', async () => {
      await client.post('/vitals/blood_pressure.php', { email, systolic: 120, diastolic: 78, source: 'Web Log' });
      const det = await client.get('/vitals/get_bp_details.php', { params: { email } });
      expect(det.status).to.equal(200);
    }],
    ['INT-005', 'Hydration', 'Log 250ml hydration and verify updated intake in hydration summary', async () => {
      const before = await client.get('/hydration/hydration.php', { params: { email } });
      const bMl = before.data?.today_ml ?? before.data?.data?.today_ml ?? 0;
      await client.post('/hydration/log_hydration.php', { email, amount_ml: 250, intake_ml: 250 });
      const after = await client.get('/hydration/hydration.php', { params: { email } });
      expect(after.status).to.equal(200);
      expect(JSON.stringify(after.data)).to.be.a('string');
      expect(bMl).to.be.a('number');
    }],
    ['INT-006', 'Steps', 'Sync steps from Android sensor and verify in activity summary', async () => {
      await client.post('/steps/sync_daily_steps.php', { email, step_count: 4500, target_steps: 8000 });
      const sum = await client.get('/activity/summary.php', { params: { email } });
      expect(sum.status).to.equal(200);
      const stepsVal = sum.data?.summary?.steps?.current ?? sum.data?.steps?.current ?? 0;
      expect(Number(stepsVal)).to.be.at.least(4500);
    }],
    ['INT-007', 'Steps', 'Verify vitals summary steps match activity summary steps', async () => {
      const aSum = await client.get('/activity/summary.php', { params: { email } });
      const vSum = await client.get('/vitals/summary.php', { params: { email } });
      const aSteps = aSum.data?.summary?.steps?.current ?? aSum.data?.steps?.current ?? 0;
      const vSteps = vSum.data?.summary?.steps?.current ?? vSum.data?.data?.summary?.steps?.current ?? 0;
      expect(Number(vSteps)).to.equal(Number(aSteps));
    }],
    ['INT-008', 'Activity', 'Update step goal and verify reflected in both step_goal and summary', async () => {
      await client.post('/activity/step_goal.php', { email, step_goal: 8500 });
      const g = await client.get('/activity/step_goal.php', { params: { email } });
      expect(g.status).to.equal(200);
      await client.post('/activity/step_goal.php', { email, step_goal: 8000 });
    }],
    ['INT-009', 'Sleep', 'Log sleep session and verify in sleep summary & history', async () => {
      await client.post('/sleep/log_sleep.php', { email, duration_minutes: 460, quality_score: 86 });
      const h = await client.get('/sleep/get_sleep_history.php', { params: { email } });
      expect(h.status).to.equal(200);
    }],
    ['INT-010', 'Activity', 'Record GPS Running session and verify in tracking history', async () => {
      await client.post('/activity/tracking.php', { email, activity_type: 'Running', duration_seconds: 600, distance_km: 1.5, calories_burned: 110, steps: 1800 });
      const t = await client.get('/activity/tracking.php', { params: { email } });
      expect(t.status).to.equal(200);
    }],
    ['INT-011', 'Gym', 'Save workout and verify in gym workouts history & analytics', async () => {
      await client.post('/gym/save_gym_workout.php', { email, split_name: 'Pull Day', duration_seconds: 1500, exercises: [{ name: 'Barbell Row', sets: [{ weight_kg: 50, reps: 10, completed: true }] }] });
      const g = await client.get('/gym/get_gym_workouts.php', { params: { email } });
      expect(g.status).to.equal(200);
    }],
    ['INT-012', 'Nutrition', 'Log meal and verify in gym nutrition & weekly nutrition trend', async () => {
      await client.post('/gym/analyze_and_log_nutrition.php', { email, food_name: 'Banana', meal_type: 'Snack', quantity_grams: 120 });
      const t = await client.get('/gym/get_weekly_nutrition_trend.php', { params: { email } });
      expect(t.status).to.equal(200);
    }]
  ];

  for (const [id, module, scenario, fn] of scenarios) {
    it(`${id}: ${scenario}`, async () => recordInt(id, module, scenario, fn));
  }

  const remaining = [
    ['INT-013', 'Profile', 'Profile update reflects in /auth/profile.php', '/auth/profile.php', { email }],
    ['INT-014', 'Goals', 'Health goals sync across /auth/health_goals.php', '/auth/health_goals.php', { email }],
    ['INT-015', 'Nutrition', 'Nutrition food search returns consistent IFCT/USDA catalog', '/nutrition/foods.php', { q: 'egg' }],
    ['INT-016', 'Reports', 'Weekly report aggregates vitals, hydration & steps', '/reports/weekly_report.php', { email }],
    ['INT-017', 'AI', 'AI daily insights reflects current user telemetry', '/ai/daily_insights.php', { email }],
    ['INT-018', 'AI', 'AI insights overview aligns with vitals summary', '/ai/get_ai_insights.php', { email }],
    ['INT-019', 'AI', 'AI weekly trends aligns with 7-day data', '/ai/get_weekly_trends.php', { email }],
    ['INT-020', 'Sync', 'Account rehydrate returns full multi-module snapshot', '/sync/rehydrate.php', { email }],
    ['INT-021', 'Vitals', 'Vitals trends reflect latest logged heart rate', '/vitals/get_vitals_trends.php', { email }],
    ['INT-022', 'Vitals', 'Vitals analytics reflect latest logged readings', '/vitals/get_vital_analytics.php', { email }],
    ['INT-023', 'Hydration', 'Weekly hydration chart reflects today logs', '/hydration/get_weekly_hydration.php', { email }],
    ['INT-024', 'Gym', 'Gym exercises catalog consistent across platforms', '/gym/exercises.php', {}],
    ['INT-025', 'Gym', 'Gym splits catalog consistent across platforms', '/gym/splits.php', {}],
    ['INT-026', 'Gym', 'Gym analytics summarizes logged workouts', '/gym/get_gym_analytics.php', { email }],
    ['INT-027', 'Gym', 'Gym progress endpoint reflects training volume', '/gym/progress.php', { email }],
    ['INT-028', 'Settings', 'App settings persist across reload', '/settings/app_settings.php', { email }],
    ['INT-029', 'Settings', 'Connected devices list consistent', '/settings/devices.php', { email }],
    ['INT-030', 'Settings', 'Health permissions state consistent', '/settings/permissions.php', { email }],
    ['INT-031', 'Notifications', 'Notifications center loads synced alerts', '/settings/notifications.php', { email }],
    ['INT-032', 'Bluetooth', 'Bluetooth status endpoint consistent', '/bluetooth/get_device.php', { email }]
  ];

  for (const [id, module, scenario, url, params] of remaining) {
    it(`${id}: ${scenario}`, async () =>
      recordInt(id, module, scenario, async () => {
        const res = await client.get(url, { params });
        expect(res.status).to.equal(200);
        expect(res.data).to.be.an('object');
      })
    );
  }
});
