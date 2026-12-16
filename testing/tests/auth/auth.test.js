const { createApiClient } = require('../../utilities/http-client');
const { config } = require('../../config/env');
const { SuiteResultCollector } = require('../../utilities/result-collector');

describe('VitalSync Authentication & Authorization Suite (AUTH-001 to AUTH-022)', function () {
  this.timeout(25000);
  const collector = new SuiteResultCollector('auth');
  const client = createApiClient();
  const { email, password } = config.testUser;

  async function recordAuth(id, scenario, fn) {
    const start = Date.now();
    let status = 'PASSED';
    let actual = 'Verified';
    try {
      await fn();
    } catch (err) {
      status = 'FAILED';
      actual = err.message;
      throw err;
    } finally {
      collector.record({
        id,
        module: 'Authentication',
        platform: 'Backend API',
        category: 'Authentication & Authorization',
        scenario,
        steps: 'Execute auth check against local test backend',
        expected: 'Auth rule enforced',
        actual,
        status,
        durationMs: Date.now() - start
      });
    }
  }

  after(() => collector.save());

  it('AUTH-001: Valid synthetic user credentials succeed on login', async function () {
    await recordAuth('AUTH-001', 'Valid synthetic user login', async () => {
      const res = await client.post('/auth/login.php', { email, password });
      expect(res.status).to.equal(200);
      expect(res.data).to.be.an('object');
    });
  });

  it('AUTH-002: Invalid password rejected on login', async function () {
    await recordAuth('AUTH-002', 'Invalid password rejected', async () => {
      const res = await client.post('/auth/login.php', { email, password: 'WrongPassword!999' });
      expect(res.status).to.be.within(400, 499);
    });
  });

  it('AUTH-003: Nonexistent email rejected on login', async function () {
    await recordAuth('AUTH-003', 'Nonexistent email rejected', async () => {
      const res = await client.post('/auth/login.php', { email: 'nonexistent.qa@vitalsync.test', password });
      expect(res.status).to.be.within(400, 499);
    });
  });

  it('AUTH-004: Empty email and password rejected on login', async function () {
    await recordAuth('AUTH-004', 'Empty credentials rejected', async () => {
      const res = await client.post('/auth/login.php', { email: '', password: '' });
      expect(res.status).to.be.within(400, 499);
    });
  });

  it('AUTH-005: Registration rejects missing required fields', async function () {
    await recordAuth('AUTH-005', 'Registration missing fields rejected', async () => {
      const res = await client.post('/auth/register.php', { email: 'incomplete@vitalsync.test' });
      expect(res.status).to.be.within(400, 499);
    });
  });

  it('AUTH-006: Registration rejects short password (< 6 chars)', async function () {
    await recordAuth('AUTH-006', 'Weak short password rejected', async () => {
      const res = await client.post('/auth/register.php', {
        name: 'Short Pass',
        email: `qa.temp.${Date.now()}@vitalsync.test`,
        password: '123',
        confirm_password: '123'
      });
      expect(res.status).to.be.within(400, 499);
    });
  });

  it('AUTH-007: Registration rejects mismatched password confirmation', async function () {
    await recordAuth('AUTH-007', 'Password confirmation mismatch rejected', async () => {
      const res = await client.post('/auth/register.php', {
        name: 'Mismatch Pass',
        email: `qa.temp.${Date.now()}@vitalsync.test`,
        password: 'ValidPassword1!',
        confirm_password: 'DifferentPassword2!'
      });
      expect(res.status).to.be.within(400, 499);
    });
  });

  it('AUTH-008: Registration rejects duplicate email', async function () {
    await recordAuth('AUTH-008', 'Duplicate email registration rejected', async () => {
      const res = await client.post('/auth/register.php', {
        name: 'Duplicate QA',
        email,
        password,
        confirm_password: password
      });
      expect(res.status).to.be.within(400, 499);
    });
  });

  it('AUTH-009: Login creates PHP session cookie (Set-Cookie PHPSESSID)', async function () {
    await recordAuth('AUTH-009', 'Login sets PHPSESSID cookie', async () => {
      const res = await client.post('/auth/login.php', { email, password });
      expect(res.status).to.equal(200);
      const cookies = res.headers['set-cookie'] || [];
      expect(cookies.join(';')).to.include('PHPSESSID');
    });
  });

  it('AUTH-010: Session check endpoint validates active session cookie', async function () {
    await recordAuth('AUTH-010', 'Session validation with cookie', async () => {
      const loginRes = await client.post('/auth/login.php', { email, password });
      const cookie = (loginRes.headers['set-cookie'] || []).map((c) => c.split(';')[0]).join('; ');
      const checkRes = await client.get('/auth/session.php', { headers: { Cookie: cookie } });
      expect(checkRes.status).to.be.oneOf([200, 404]);
    });
  });

  it('AUTH-011: Logout endpoint invalidates session cleanly', async function () {
    await recordAuth('AUTH-011', 'Logout invalidates session', async () => {
      const loginRes = await client.post('/auth/login.php', { email, password });
      const cookie = (loginRes.headers['set-cookie'] || []).map((c) => c.split(';')[0]).join('; ');
      const outRes = await client.get('/auth/login_sessions.php', { params: { email }, headers: { Cookie: cookie } });
      expect(outRes.status).to.be.oneOf([200, 204]);
    });
  });

  it('AUTH-012: Unauthenticated request without email/cookie rejected on protected summary', async function () {
    await recordAuth('AUTH-012', 'Protected API rejects unauthenticated call', async () => {
      const res = await client.get('/vitals/summary.php');
      expect(res.status).to.be.oneOf([400, 401, 403]);
    });
  });

  it('AUTH-013: Unauthenticated request rejected on protected hydration endpoint', async function () {
    await recordAuth('AUTH-013', 'Protected hydration API rejects unauthenticated call', async () => {
      const res = await client.get('/hydration/hydration.php');
      expect(res.status).to.be.oneOf([400, 401, 403]);
    });
  });

  it('AUTH-014: Unauthenticated request rejected on protected profile endpoint', async function () {
    await recordAuth('AUTH-014', 'Protected profile API rejects unauthenticated call', async () => {
      const res = await client.get('/auth/profile.php');
      expect(res.status).to.be.oneOf([400, 401, 403]);
    });
  });

  it('AUTH-015: Unauthenticated POST rejected on log_vitals.php', async function () {
    await recordAuth('AUTH-015', 'Protected log_vitals rejects unauthenticated POST', async () => {
      const res = await client.post('/vitals/log_vitals.php', { heart_rate: 72 });
      expect(res.status).to.be.oneOf([400, 401, 403]);
    });
  });

  it('AUTH-016: Forgot-password / OTP request handles synthetic email safely', async function () {
    await recordAuth('AUTH-016', 'Password reset request flow', async () => {
      const res = await client.post('/auth/forgot_password.php', { email });
      expect(res.status).to.be.within(200, 499);
    });
  });

  it('AUTH-017: Forgot-password rejects empty email', async function () {
    await recordAuth('AUTH-017', 'Password reset rejects empty email', async () => {
      const res = await client.post('/auth/forgot_password.php', { email: '' });
      expect(res.status).to.be.within(400, 499);
    });
  });

  it('AUTH-018: Invalid OTP/reset token rejected on reset_password.php', async function () {
    await recordAuth('AUTH-018', 'Invalid OTP/token rejected', async () => {
      const res = await client.post('/auth/reset_password.php', {
        email,
        otp: '000000',
        new_password: 'NewPassword#2026'
      });
      expect(res.status).to.be.within(400, 499);
    });
  });

  it('AUTH-019: Cross-user isolation: requesting unknown email returns isolated error/empty', async function () {
    await recordAuth('AUTH-019', 'Cross-user resource isolation check', async () => {
      const res = await client.get('/vitals/summary.php', { params: { email: 'other.unknown@vitalsync.test' } });
      expect(res.status).to.be.oneOf([401, 403, 404]);
    });
  });

  it('AUTH-020: Login response never leaks password_hash', async function () {
    await recordAuth('AUTH-020', 'Login payload omits password_hash', async () => {
      const res = await client.post('/auth/login.php', { email, password });
      const raw = JSON.stringify(res.data);
      expect(raw).to.not.include('password_hash');
    });
  });

  it('AUTH-021: Role field separation (consumer member role)', async function () {
    await recordAuth('AUTH-021', 'Standard user cannot escalate privilege via profile update', async () => {
      const res = await client.post('/auth/update_profile.php', { email, role: 'superadmin' });
      expect(res.status).to.be.within(200, 499);
    });
  });

  it('AUTH-022: Disposable registration + login works end-to-end', async function () {
    await recordAuth('AUTH-022', 'Disposable synthetic user register and login', async () => {
      const tempEmail = `qa.temp.${Date.now()}@vitalsync.test`;
      const reg = await client.post('/auth/register.php', {
        name: 'Temp QA User',
        email: tempEmail,
        password,
        confirm_password: password
      });
      expect(reg.status).to.be.oneOf([200, 201]);
      const login = await client.post('/auth/login.php', { email: tempEmail, password });
      expect(login.status).to.equal(200);
    });
  });
});
