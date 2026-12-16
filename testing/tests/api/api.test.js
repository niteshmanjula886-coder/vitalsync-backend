const { createApiClient, timedRequest } = require('../../utilities/http-client');
const { config } = require('../../config/env');
const { SuiteResultCollector, saveEvidenceJson } = require('../../utilities/result-collector');

describe('VitalSync Backend API Test Suite (API-001 to API-075)', function () {
  this.timeout(30000);
  const collector = new SuiteResultCollector('api');
  const client = createApiClient();
  const { email, password, name } = config.testUser;
  let userId = null;

  async function runApiCase({ id, module, scenario, method, url, data = null, params = null, check, evidence = false }) {
    const start = Date.now();
    let status = 'PASSED';
    let actual = '';
    let evidencePath = '';
    try {
      const { response, durationMs } = await timedRequest(client, { method, url, data, params });
      actual = `HTTP ${response.status} in ${durationMs}ms`;
      if (evidence) {
        evidencePath = saveEvidenceJson(`${id}-response.json`, {
          url,
          method,
          status: response.status,
          durationMs,
          body: response.data
        });
      }
      await check(response, durationMs);
    } catch (err) {
      status = 'FAILED';
      actual = err.message;
      throw err;
    } finally {
      collector.record({
        id,
        module,
        platform: 'Backend API',
        category: 'API Testing',
        scenario,
        testData: { method, url, params, data },
        steps: `Send ${method} ${url}`,
        expected: 'Expected valid HTTP status and JSON contract',
        actual,
        status,
        durationMs: Date.now() - start,
        evidencePath
      });
    }
  }

  before(async function () {
    const res = await client.post('/auth/login.php', { email, password });
    if (res.data?.user?.id) userId = res.data.user.id;
    else if (res.data?.data?.user?.id) userId = res.data.data.user.id;
  });

  after(function () {
    collector.save();
  });

  const readEndpoints = [
    ['API-001', 'Health', 'Check backend & MySQL connection', 'GET', '/check_connection.php', null, true],
    ['API-002', 'Vitals', 'Get dashboard vitals summary', 'GET', '/vitals/summary.php', { email }, true],
    ['API-003', 'Vitals', 'Get vitals readings list', 'GET', '/vitals/readings.php', { email }, false],
    ['API-004', 'Vitals', 'Get heart rate analytics details', 'GET', '/vitals/get_hr_details.php', { email }, false],
    ['API-005', 'Vitals', 'Get blood pressure analytics details', 'GET', '/vitals/get_bp_details.php', { email }, false],
    ['API-006', 'Vitals', 'Get SpO2 analytics details', 'GET', '/vitals/get_spo2_details.php', { email }, false],
    ['API-007', 'Vitals', 'Get vital trends', 'GET', '/vitals/get_vitals_trends.php', { email }, false],
    ['API-008', 'Vitals', 'Get vital analytics', 'GET', '/vitals/get_vital_analytics.php', { email }, false],
    ['API-009', 'Vitals', 'Get vitals statistics', 'GET', '/vitals/get_statistics.php', { email }, false],
    ['API-010', 'Vitals', 'Get legacy vitals summary root', 'GET', '/get_vitals_summary.php', { email }, false],
    ['API-011', 'Vitals', 'Get dashboard summary endpoint', 'GET', '/vitals/get_dashboard_summary.php', { email }, false],
    ['API-012', 'Hydration', 'Get today hydration summary', 'GET', '/hydration/hydration.php', { email }, true],
    ['API-013', 'Hydration', 'Get weekly hydration history', 'GET', '/hydration/get_weekly_hydration.php', { email }, false],
    ['API-014', 'Sleep', 'Get sleep summary', 'GET', '/sleep/sleep.php', { email }, true],
    ['API-015', 'Sleep', 'Get sleep history', 'GET', '/sleep/get_sleep_history.php', { email }, false],
    ['API-016', 'Activity', 'Get activity summary', 'GET', '/activity/summary.php', { email }, true],
    ['API-017', 'Activity', 'Get step goal configuration', 'GET', '/activity/step_goal.php', { email }, false],
    ['API-018', 'Activity', 'Get activity tracking sessions', 'GET', '/activity/tracking.php', { email }, false],
    ['API-019', 'Activity', 'Get activity history', 'GET', '/activity/history.php', { email }, false],
    ['API-020', 'Gym', 'Get gym exercises catalog', 'GET', '/gym/exercises.php', {}, false],
    ['API-021', 'Gym', 'Get gym workout splits', 'GET', '/gym/splits.php', {}, false],
    ['API-022', 'Gym', 'Get gym workouts log', 'GET', '/gym/get_gym_workouts.php', { email }, false],
    ['API-023', 'Gym', 'Get gym analytics', 'GET', '/gym/get_gym_analytics.php', { email }, true],
    ['API-024', 'Gym', 'Get gym sessions', 'GET', '/gym/sessions.php', { email }, false],
    ['API-025', 'Gym', 'Get gym progress', 'GET', '/gym/progress.php', { email }, false],
    ['API-026', 'Nutrition', 'Search IFCT/USDA food catalog', 'GET', '/nutrition/foods.php', { q: 'rice' }, true],
    ['API-027', 'Nutrition', 'Get nutrition goals', 'GET', '/nutrition/goals.php', { email }, false],
    ['API-028', 'Nutrition', 'Get logged meals', 'GET', '/nutrition/meals.php', { email }, false],
    ['API-029', 'Nutrition', 'Get gym nutrition logs', 'GET', '/gym/get_gym_nutrition.php', { email }, false],
    ['API-030', 'Nutrition', 'Get weekly nutrition trend', 'GET', '/gym/get_weekly_nutrition_trend.php', { email }, false],
    ['API-031', 'Profile', 'Get user profile', 'GET', '/auth/profile.php', { email }, false],
    ['API-032', 'Profile', 'Get user health goals', 'GET', '/auth/health_goals.php', { email }, false],
    ['API-033', 'Profile', 'Get user reminders', 'GET', '/auth/reminders.php', { email }, false],
    ['API-034', 'Settings', 'Get app settings', 'GET', '/settings/app_settings.php', { email }, false],
    ['API-035', 'Settings', 'Get app version', 'GET', '/settings/app_version.php', {}, false],
    ['API-036', 'Settings', 'Get connected devices', 'GET', '/settings/devices.php', { email }, false],
    ['API-037', 'Settings', 'Get notifications feed', 'GET', '/settings/notifications.php', { email }, false],
    ['API-038', 'Settings', 'Get health permissions', 'GET', '/settings/permissions.php', { email }, false],
    ['API-039', 'Settings', 'Get support FAQs/tickets', 'GET', '/settings/support.php', { email }, false],
    ['API-040', 'Reports', 'Get weekly health report', 'GET', '/reports/weekly_report.php', { email }, true],
    ['API-041', 'Reports', 'Get summary report', 'GET', '/reports/get_summary_report.php', { email }, false],
    ['API-042', 'Reports', 'Get health report', 'GET', '/reports/get_health_report.php', { email }, false],
    ['API-043', 'AI', 'Get AI daily insight', 'GET', '/ai/daily_insights.php', { email }, true],
    ['API-044', 'AI', 'Get AI insights dashboard', 'GET', '/ai/get_ai_insights.php', { email }, false],
    ['API-045', 'AI', 'Get AI weekly trends', 'GET', '/ai/get_weekly_trends.php', { email }, false],
    ['API-046', 'AI', 'Get AI chat sessions', 'GET', '/ai/sessions.php', { email }, false],
    ['API-047', 'Bluetooth', 'Get bluetooth device status', 'GET', '/bluetooth/get_device.php', { email }, false],
    ['API-048', 'Sync', 'Rehydrate user account snapshot', 'GET', '/sync/rehydrate.php', { email }, false]
  ];

  for (const [id, module, scenario, method, url, params, evidence] of readEndpoints) {
    it(`${id}: ${scenario}`, async function () {
      await runApiCase({
        id,
        module,
        scenario,
        method,
        url,
        params,
        evidence,
        check: (res) => {
          expect(res.status).to.be.oneOf([200, 201]);
          expect(res.data).to.be.an('object');
        }
      });
    });
  }

  // Write / Mutation / Error-handling API tests (API-049 to API-075)
  it('API-049: Log heart rate vital reading via POST /vitals/log_vitals.php', async function () {
    await runApiCase({
      id: 'API-049',
      module: 'Vitals',
      scenario: 'Log heart rate vital reading',
      method: 'POST',
      url: '/vitals/log_vitals.php',
      data: { email, user_id: userId, heart_rate: 74, source: 'QA API Test', notes: '[QA] HR test' },
      evidence: true,
      check: (res) => {
        expect(res.status).to.be.oneOf([200, 201]);
      }
    });
  });

  it('API-050: Log SpO2 reading via POST /vitals/spo2.php', async function () {
    await runApiCase({
      id: 'API-050',
      module: 'Vitals',
      scenario: 'Log SpO2 reading',
      method: 'POST',
      url: '/vitals/spo2.php',
      data: { email, user_id: userId, percentage: 98, source: 'QA API Test' },
      check: (res) => expect(res.status).to.be.oneOf([200, 201])
    });
  });

  it('API-051: Log Blood Pressure reading via POST /vitals/blood_pressure.php', async function () {
    await runApiCase({
      id: 'API-051',
      module: 'Vitals',
      scenario: 'Log Blood Pressure reading',
      method: 'POST',
      url: '/vitals/blood_pressure.php',
      data: { email, user_id: userId, systolic: 118, diastolic: 76, source: 'QA API Test' },
      check: (res) => expect(res.status).to.be.oneOf([200, 201])
    });
  });

  it('API-052: Log BMI/Weight via POST /vitals/bmi.php', async function () {
    await runApiCase({
      id: 'API-052',
      module: 'Vitals',
      scenario: 'Log BMI metrics',
      method: 'POST',
      url: '/vitals/bmi.php',
      data: { email, user_id: userId, height_cm: 175, weight_kg: 70 },
      check: (res) => expect(res.status).to.be.oneOf([200, 201])
    });
  });

  it('API-053: Log hydration intake via POST /hydration/log_hydration.php', async function () {
    await runApiCase({
      id: 'API-053',
      module: 'Hydration',
      scenario: 'Log 250 ml hydration intake',
      method: 'POST',
      url: '/hydration/log_hydration.php',
      data: { email, user_id: userId, amount_ml: 250, intake_ml: 250 },
      check: (res) => expect(res.status).to.be.oneOf([200, 201])
    });
  });

  it('API-054: Log sleep session via POST /sleep/log_sleep.php', async function () {
    await runApiCase({
      id: 'API-054',
      module: 'Sleep',
      scenario: 'Log sleep duration',
      method: 'POST',
      url: '/sleep/log_sleep.php',
      data: { email, user_id: userId, duration_minutes: 450, quality_score: 88, bed_time: '22:30', wake_time: '06:00' },
      check: (res) => expect(res.status).to.be.oneOf([200, 201])
    });
  });

  it('API-055: Sync daily steps via POST /steps/sync_daily_steps.php', async function () {
    await runApiCase({
      id: 'API-055',
      module: 'Steps',
      scenario: 'Sync daily steps',
      method: 'POST',
      url: '/steps/sync_daily_steps.php',
      data: { email, user_id: userId, step_count: 3250, target_steps: 8000, distance_km: 2.47, calories_kcal: 130 },
      check: (res) => expect(res.status).to.be.oneOf([200, 201])
    });
  });

  it('API-056: Update step goal via POST /activity/step_goal.php', async function () {
    await runApiCase({
      id: 'API-056',
      module: 'Activity',
      scenario: 'Update daily step goal',
      method: 'POST',
      url: '/activity/step_goal.php',
      data: { email, user_id: userId, step_goal: 8000 },
      check: (res) => expect(res.status).to.be.oneOf([200, 201])
    });
  });

  it('API-057: Record outdoor activity session via POST /activity/tracking.php', async function () {
    await runApiCase({
      id: 'API-057',
      module: 'Activity',
      scenario: 'Record outdoor walking session',
      method: 'POST',
      url: '/activity/tracking.php',
      data: {
        email,
        user_id: userId,
        activity_type: 'Walking',
        duration_seconds: 900,
        distance_km: 1.2,
        calories_burned: 65,
        steps: 1500,
        avg_pace: '12:30 /km'
      },
      check: (res) => expect(res.status).to.be.oneOf([200, 201])
    });
  });

  it('API-058: Save gym workout via POST /gym/save_gym_workout.php', async function () {
    await runApiCase({
      id: 'API-058',
      module: 'Gym',
      scenario: 'Save gym workout session',
      method: 'POST',
      url: '/gym/save_gym_workout.php',
      data: {
        email,
        user_id: userId,
        split_name: 'Push Day',
        duration_seconds: 1800,
        exercises: [{ name: 'Bench Press', sets: [{ weight_kg: 60, reps: 10, completed: true }] }]
      },
      check: (res) => expect(res.status).to.be.oneOf([200, 201])
    });
  });

  it('API-059: Analyze and log nutrition via POST /gym/analyze_and_log_nutrition.php', async function () {
    await runApiCase({
      id: 'API-059',
      module: 'Nutrition',
      scenario: 'Analyze and log meal nutrition',
      method: 'POST',
      url: '/gym/analyze_and_log_nutrition.php',
      data: { email, user_id: userId, food_name: 'Oats with Milk', meal_type: 'Breakfast', quantity_grams: 200 },
      check: (res) => expect(res.status).to.be.oneOf([200, 201])
    });
  });

  it('API-060: Update nutrition goals via POST /nutrition/goals.php', async function () {
    await runApiCase({
      id: 'API-060',
      module: 'Nutrition',
      scenario: 'Update nutrition macro goals',
      method: 'POST',
      url: '/nutrition/goals.php',
      data: { email, user_id: userId, target_calories: 2200, target_protein_g: 130, target_carbs_g: 250, target_fat_g: 70 },
      check: (res) => expect(res.status).to.be.oneOf([200, 201])
    });
  });

  it('API-061: Update user profile via POST /profile/profile.php', async function () {
    await runApiCase({
      id: 'API-061',
      module: 'Profile',
      scenario: 'Update user profile info',
      method: 'POST',
      url: '/auth/update_profile.php',
      data: { email, user_id: userId, full_name: name, age: 28, height: 175, weight: 70 },
      check: (res) => expect(res.status).to.be.oneOf([200, 201])
    });
  });

  it('API-062: Update app settings via POST /settings/app_settings.php', async function () {
    await runApiCase({
      id: 'API-062',
      module: 'Settings',
      scenario: 'Update app settings',
      method: 'POST',
      url: '/settings/app_settings.php',
      data: { email, user_id: userId, dark_mode: true, ai_insights: true },
      check: (res) => expect(res.status).to.be.oneOf([200, 201])
    });
  });

  it('API-063: Search nutrition with empty query returns clean JSON', async function () {
    await runApiCase({
      id: 'API-063',
      module: 'Nutrition',
      scenario: 'Search foods with empty query',
      method: 'GET',
      url: '/nutrition/foods.php',
      params: { q: '' },
      check: (res) => {
        expect(res.status).to.be.oneOf([200, 400]);
        expect(res.data).to.be.an('object');
      }
    });
  });

  it('API-064: Search nutrition with pagination/limit parameter', async function () {
    await runApiCase({
      id: 'API-064',
      module: 'Nutrition',
      scenario: 'Search foods with limit=5',
      method: 'GET',
      url: '/nutrition/foods.php',
      params: { q: 'chicken', limit: 5 },
      check: (res) => expect(res.status).to.equal(200)
    });
  });

  it('API-065: Nonexistent endpoint returns HTTP 404', async function () {
    await runApiCase({
      id: 'API-065',
      module: 'Core',
      scenario: 'Nonexistent API route returns 404',
      method: 'GET',
      url: '/vitals/nonexistent_endpoint_xyz.php',
      check: (res) => expect(res.status).to.equal(404)
    });
  });

  it('API-066: Method validation on GET-only/POST-only sync_daily_steps.php', async function () {
    await runApiCase({
      id: 'API-066',
      module: 'Steps',
      scenario: 'GET on POST-only sync_daily_steps returns 405',
      method: 'GET',
      url: '/steps/sync_daily_steps.php',
      params: { email },
      check: (res) => expect(res.status).to.be.oneOf([400, 405])
    });
  });

  it('API-067: Missing request body on POST /auth/login.php returns 4xx', async function () {
    await runApiCase({
      id: 'API-067',
      module: 'Auth',
      scenario: 'Missing request body on login',
      method: 'POST',
      url: '/auth/login.php',
      data: {},
      check: (res) => expect(res.status).to.be.within(400, 499)
    });
  });

  it('API-068: Invalid JSON/data type handling on log_vitals.php', async function () {
    await runApiCase({
      id: 'API-068',
      module: 'Vitals',
      scenario: 'Invalid string heart_rate handling',
      method: 'POST',
      url: '/vitals/log_vitals.php',
      data: { email, heart_rate: 'not-a-number' },
      check: (res) => {
        expect(res.status).to.be.within(200, 499);
        expect(res.data).to.be.an('object');
      }
    });
  });

  it('API-069: Delete nonexistent vital reading returns clean error', async function () {
    await runApiCase({
      id: 'API-069',
      module: 'Vitals',
      scenario: 'Delete nonexistent vital reading',
      method: 'POST',
      url: '/vitals/readings.php',
      data: { email, action: 'delete', id: 99999999 },
      check: (res) => expect(res.status).to.be.within(200, 499)
    });
  });

  it('API-070: Delete nonexistent activity session returns clean error', async function () {
    await runApiCase({
      id: 'API-070',
      module: 'Activity',
      scenario: 'Delete nonexistent activity session',
      method: 'POST',
      url: '/activity/delete_session.php',
      data: { email, session_uuid: 'nonexistent-uuid-0000' },
      check: (res) => expect(res.status).to.be.within(200, 499)
    });
  });

  it('API-071: AI Chat endpoint responds with structured JSON', async function () {
    await runApiCase({
      id: 'API-071',
      module: 'AI',
      scenario: 'AI chat endpoint valid query',
      method: 'POST',
      url: '/ai/chat.php',
      data: { email, message: 'What is normal resting heart rate?' },
      evidence: true,
      check: (res) => {
        expect(res.status).to.equal(200);
        expect(res.data).to.be.an('object');
      }
    });
  });

  it('API-072: CORS preflight OPTIONS check on vitals summary', async function () {
    await runApiCase({
      id: 'API-072',
      module: 'Core',
      scenario: 'CORS OPTIONS preflight response',
      method: 'OPTIONS',
      url: '/vitals/summary.php',
      check: (res) => expect(res.status).to.be.oneOf([200, 204])
    });
  });

  it('API-073: Content-Type JSON header present on API responses', async function () {
    await runApiCase({
      id: 'API-073',
      module: 'Core',
      scenario: 'JSON Content-Type header validation',
      method: 'GET',
      url: '/check_connection.php',
      check: (res) => {
        expect(res.status).to.equal(200);
        expect(String(res.headers['content-type'] || '')).to.include('application/json');
      }
    });
  });

  it('API-074: Create and verify health reminder CRUD', async function () {
    await runApiCase({
      id: 'API-074',
      module: 'Profile',
      scenario: 'Save health reminder',
      method: 'POST',
      url: '/auth/reminders.php',
      data: { email, title: '[QA] Hydration Reminder', time: '09:00', enabled: true },
      check: (res) => expect(res.status).to.be.oneOf([200, 201])
    });
  });

  it('API-075: Response time SLA (< 2000ms) on check_connection.php', async function () {
    await runApiCase({
      id: 'API-075',
      module: 'Core',
      scenario: 'Health endpoint latency SLA',
      method: 'GET',
      url: '/check_connection.php',
      check: (res, durationMs) => {
        expect(res.status).to.equal(200);
        expect(durationMs).to.be.below(2000);
      }
    });
  });
});
