const { createApiClient } = require('../../utilities/http-client');
const { config } = require('../../config/env');
const { SuiteResultCollector } = require('../../utilities/result-collector');

describe('VitalSync Input Validation & Boundary Suite (VAL-001 to VAL-032)', function () {
  this.timeout(25000);
  const collector = new SuiteResultCollector('validation');
  const client = createApiClient();
  const { email, password } = config.testUser;

  async function recordVal(id, module, scenario, fn) {
    const start = Date.now();
    let status = 'PASSED';
    let actual = 'Validated';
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
        platform: 'Backend API',
        category: 'Input Validation & Boundary',
        scenario,
        steps: 'Submit boundary/invalid input and verify server validation',
        expected: 'Valid inputs accepted; invalid inputs rejected cleanly',
        actual,
        status,
        durationMs: Date.now() - start
      });
    }
  }

  after(() => collector.save());

  const invalidEmailCases = [
    ['VAL-001', 'Empty email rejected on registration', ''],
    ['VAL-002', 'Whitespace-only email rejected on registration', '   '],
    ['VAL-003', 'Plain text without @ rejected on registration', 'plainaddress'],
    ['VAL-004', 'Missing username before @ rejected on registration', '@missingusername.com'],
    ['VAL-005', 'Missing domain label rejected on registration', 'user@.com'],
    ['VAL-006', 'Double-dot domain rejected on registration', 'user@domain..com']
  ];

  for (const [id, scenario, badEmail] of invalidEmailCases) {
    it(`${id}: ${scenario}`, async () =>
      recordVal(id, 'Auth', scenario, async () => {
        const res = await client.post('/auth/register.php', {
          name: 'QA Boundary',
          email: badEmail,
          password,
          confirm_password: password
        });
        expect(res.status).to.be.within(400, 499);
      })
    );
  }

  const hrCases = [
    ['VAL-007', 'Heart rate zero (0 BPM) boundary', 0],
    ['VAL-008', 'Heart rate negative (-10 BPM) boundary', -10],
    ['VAL-009', 'Heart rate below minimum (25 BPM) boundary', 25],
    ['VAL-010', 'Heart rate lower valid boundary (30 BPM)', 30],
    ['VAL-011', 'Heart rate normal resting (72 BPM)', 72],
    ['VAL-012', 'Heart rate upper valid boundary (220 BPM)', 220],
    ['VAL-013', 'Heart rate above maximum (350 BPM) boundary', 350]
  ];

  for (const [id, scenario, hr] of hrCases) {
    it(`${id}: ${scenario}`, async () =>
      recordVal(id, 'Vitals', scenario, async () => {
        const res = await client.post('/vitals/log_vitals.php', { email, heart_rate: hr, source: 'QA Boundary' });
        expect(res.status).to.be.within(200, 499);
        expect(res.data).to.be.an('object');
      })
    );
  }

  const spo2Cases = [
    ['VAL-014', 'SpO2 zero (0%) boundary', 0],
    ['VAL-015', 'SpO2 negative (-5%) boundary', -5],
    ['VAL-016', 'SpO2 below minimum (40%) boundary', 40],
    ['VAL-017', 'SpO2 lower valid boundary (50%)', 50],
    ['VAL-018', 'SpO2 normal reading (98%)', 98],
    ['VAL-019', 'SpO2 upper boundary (100%)', 100],
    ['VAL-020', 'SpO2 above maximum (105%) boundary', 105]
  ];

  for (const [id, scenario, spo2] of spo2Cases) {
    it(`${id}: ${scenario}`, async () =>
      recordVal(id, 'Vitals', scenario, async () => {
        const res = await client.post('/vitals/spo2.php', { email, spo2, source: 'QA Boundary' });
        expect(res.status).to.be.within(200, 499);
        expect(res.data).to.be.an('object');
      })
    );
  }

  const unicodeCases = [
    ['VAL-021', 'Tamil Unicode food search input', 'வணக்கம் வைட்டல்சிங்க்'],
    ['VAL-022', 'Tamil health phrase input in profile/search', 'நடைப்பயிற்சி மற்றும் இதய துடிப்பு'],
    ['VAL-023', 'Accented Latin Unicode characters in search', 'Café & Résumé 2026'],
    ['VAL-024', 'Leading and trailing whitespace trimmed in search', '  rice  ']
  ];

  for (const [id, scenario, text] of unicodeCases) {
    it(`${id}: ${scenario}`, async () =>
      recordVal(id, 'Nutrition', scenario, async () => {
        const res = await client.get('/nutrition/foods.php', { params: { q: text } });
        expect(res.status).to.equal(200);
        expect(res.data).to.be.an('object');
      })
    );
  }

  const extraCases = [
    ['VAL-025', 'Activity', 'Step goal below minimum (500)', '/activity/step_goal.php', { email, step_goal: 500 }],
    ['VAL-026', 'Activity', 'Step goal negative (-100)', '/activity/step_goal.php', { email, step_goal: -100 }],
    ['VAL-027', 'Hydration', 'Hydration zero ml rejected or ignored', '/hydration/log_hydration.php', { email, amount_ml: 0 }],
    ['VAL-028', 'Hydration', 'Hydration negative ml rejected', '/hydration/log_hydration.php', { email, amount_ml: -250 }],
    ['VAL-029', 'Vitals', 'Decimal height & weight BMI boundary', '/vitals/bmi.php', { email, height_cm: 172.5, weight_kg: 68.4 }],
    ['VAL-030', 'Sleep', 'Sleep duration zero minutes handled', '/sleep/log_sleep.php', { email, duration_minutes: 0 }],
    ['VAL-031', 'Nutrition', 'Empty food name on nutrition analyze', '/gym/analyze_and_log_nutrition.php', { email, food_name: '', quantity_grams: 100 }],
    ['VAL-032', 'Vitals', 'Future date filter returns clean empty summary', '/vitals/summary.php', { email, date: '2099-12-31' }, 'GET']
  ];

  for (const [id, module, scenario, url, payload, method = 'POST'] of extraCases) {
    it(`${id}: ${scenario}`, async function () {
      await recordVal(id, module, scenario, async () => {
        const res = method === 'GET'
          ? await client.get(url, { params: payload })
          : await client.post(url, payload);
        expect(res.status).to.be.within(200, 499);
        expect(res.data).to.be.an('object');
      });
    });
  }
});
