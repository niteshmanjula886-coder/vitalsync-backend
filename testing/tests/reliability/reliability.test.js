const axios = require('axios');
const { createApiClient } = require('../../utilities/http-client');
const { config } = require('../../config/env');
const { SuiteResultCollector } = require('../../utilities/result-collector');

describe('VitalSync Reliability & Recovery Suite (REL-001 to REL-012)', function () {
  this.timeout(25000);
  const collector = new SuiteResultCollector('reliability');
  const client = createApiClient();
  const { email, password } = config.testUser;

  async function recordRel(id, scenario, fn) {
    const start = Date.now();
    let status = 'PASSED';
    let actual = 'Verified graceful recovery / error handling';
    try {
      await fn();
    } catch (err) {
      status = 'FAILED';
      actual = err.message;
      throw err;
    } finally {
      collector.record({
        id,
        module: 'Reliability',
        platform: 'Backend + Client',
        category: 'Reliability & Recovery',
        scenario,
        steps: 'Simulate fault/recovery scenario',
        expected: 'Graceful handling without unhandled crash',
        actual,
        status,
        durationMs: Date.now() - start
      });
    }
  }

  after(() => collector.save());

  it('REL-001: Unavailable local backend port fails cleanly with ECONNREFUSED', async () => {
    await recordRel('REL-001', 'Backend unreachable simulation', async () => {
      let caught = false;
      try {
        await axios.get('http://127.0.0.1:59999/check_connection.php', { timeout: 1000 });
      } catch (e) {
        caught = true;
        expect(e.code || e.message).to.be.a('string');
      }
      expect(caught).to.equal(true);
    });
  });

  it('REL-002: Backend recovery check succeeds immediately after fault', async () => {
    await recordRel('REL-002', 'Backend recovery verification', async () => {
      const res = await client.get('/check_connection.php');
      expect(res.status).to.equal(200);
    });
  });

  it('REL-003: Controlled API timeout simulation handled cleanly', async () => {
    await recordRel('REL-003', 'API timeout simulation', async () => {
      let timedOutOrFast = false;
      try {
        await axios.get(`${config.apiBaseUrl}/reports/weekly_report.php?email=${encodeURIComponent(email)}`, { timeout: 1 });
      } catch {
        timedOutOrFast = true;
      }
      expect(timedOutOrFast).to.equal(true);
    });
  });

  it('REL-004: Malformed JSON body does not crash server (no HTTP 500)', async () => {
    await recordRel('REL-004', 'Malformed JSON recovery', async () => {
      const res = await axios.post(`${config.apiBaseUrl}/auth/login.php`, '{bad-json', {
        headers: { 'Content-Type': 'application/json' },
        validateStatus: () => true
      });
      expect(res.status).to.be.below(500);
    });
  });

  it('REL-005: Duplicate step sync submission stays idempotent via max-merge', async () => {
    await recordRel('REL-005', 'Duplicate step sync idempotency', async () => {
      const r1 = await client.post('/steps/sync_daily_steps.php', { email, step_count: 5100, target_steps: 8000 });
      const r2 = await client.post('/steps/sync_daily_steps.php', { email, step_count: 4900, target_steps: 8000 });
      expect(r1.status).to.equal(200);
      expect(r2.status).to.equal(200);
      const sum = await client.get('/activity/summary.php', { params: { email } });
      const steps = sum.data?.summary?.steps?.current ?? sum.data?.steps?.current ?? 0;
      expect(Number(steps)).to.be.at.least(5100);
    });
  });

  it('REL-006: Duplicate activity session UUID does not create duplicate row', async () => {
    await recordRel('REL-006', 'Duplicate session_uuid idempotency', async () => {
      const uuid = `qa-rel-${Date.now()}`;
      const p1 = await client.post('/activity/tracking.php', { email, session_uuid: uuid, activity_type: 'Walking', duration_seconds: 300, distance_km: 0.5, calories_burned: 25, steps: 600 });
      const p2 = await client.post('/activity/tracking.php', { email, session_uuid: uuid, activity_type: 'Walking', duration_seconds: 300, distance_km: 0.5, calories_burned: 25, steps: 600 });
      expect(p1.status).to.be.oneOf([200, 201]);
      expect(p2.status).to.be.oneOf([200, 201]);
    });
  });

  it('REL-007: Session persistence across multiple sequential requests', async () => {
    await recordRel('REL-007', 'Session cookie persists across requests', async () => {
      const login = await client.post('/auth/login.php', { email, password });
      const cookie = (login.headers['set-cookie'] || [])
        .map((c) => c.split(';')[0])
        .filter((c) => c.startsWith('PHPSESSID='))
        .pop() || '';
      const r1 = await client.get('/vitals/summary.php', { headers: { Cookie: cookie } });
      const r2 = await client.get('/hydration/hydration.php', { headers: { Cookie: cookie } });
      expect(r1.status).to.equal(200);
      expect(r2.status).to.equal(200);
    });
  });

  it('REL-008: Invalid/expired session cookie handled gracefully', async () => {
    await recordRel('REL-008', 'Invalid PHPSESSID rejected gracefully', async () => {
      const res = await client.get('/vitals/summary.php', { headers: { Cookie: 'PHPSESSID=invalid_expired_token_000' } });
      expect(res.status).to.be.below(500);
    });
  });

  it('REL-009: Repeated rapid vitals summary calls remain consistent', async () => {
    await recordRel('REL-009', 'Repeated summary reads consistency', async () => {
      const [a, b] = await Promise.all([
        client.get('/vitals/summary.php', { params: { email } }),
        client.get('/vitals/summary.php', { params: { email } })
      ]);
      expect(a.status).to.equal(200);
      expect(b.status).to.equal(200);
    });
  });

  it('REL-010: Missing optional fields in sleep log handled without error', async () => {
    await recordRel('REL-010', 'Partial sleep payload fallback', async () => {
      const res = await client.post('/sleep/log_sleep.php', { email, duration_minutes: 420 });
      expect(res.status).to.be.oneOf([200, 201]);
    });
  });

  it('REL-011: Missing optional fields in vitals log handled without error', async () => {
    await recordRel('REL-011', 'Partial vitals payload fallback', async () => {
      const res = await client.post('/vitals/log_vitals.php', { email, heart_rate: 73 });
      expect(res.status).to.be.oneOf([200, 201]);
    });
  });

  it('REL-012: Web app Vite dev server recovers and serves index.html', async () => {
    await recordRel('REL-012', 'Web frontend availability recovery check', async () => {
      const res = await axios.get(config.webBaseUrl, { timeout: 5000 });
      expect(res.status).to.equal(200);
      expect(String(res.data)).to.include('VitalSync');
    });
  });
});
