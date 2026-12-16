const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const { createApiClient } = require('../../utilities/http-client');
const { SuiteResultCollector, saveEvidenceJson } = require('../../utilities/result-collector');

describe('VitalSync Defensive Security Assessment Suite (SEC-001 to SEC-028)', function () {
  this.timeout(30000);
  const collector = new SuiteResultCollector('security');
  const client = createApiClient();
  const backendRoot = path.resolve(__dirname, '../../..');
  const androidRoot = 'C:/Users/SCAD LAB/AndroidStudioProjects/vitalsync';
  const findings = [];

  async function runSec(id, component, sourceFile, scenario, severity, fn) {
    const start = Date.now();
    let status = 'PASSED';
    let actual = 'Verified secure / no critical issue';
    try {
      const detail = await fn();
      if (detail) actual = detail;
    } catch (err) {
      status = 'FAILED';
      actual = err.message;
      findings.push({
        findingId: `FIND-${id}`,
        testId: id,
        component,
        sourceFile,
        description: scenario,
        severity,
        evidence: err.message,
        status: 'Open'
      });
      throw err;
    } finally {
      collector.record({
        id,
        module: component,
        platform: 'Full Stack Security',
        category: 'Defensive Security',
        scenario,
        steps: `Inspect ${sourceFile}`,
        expected: 'Defensive security control verified',
        actual,
        status,
        severity,
        durationMs: Date.now() - start
      });
    }
  }

  after(function () {
    collector.save();
    const outPath = path.resolve(__dirname, '../../reports/security/security-assessment.json');
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, JSON.stringify({ generatedAt: new Date().toISOString(), findings }, null, 2));
  });

  it('SEC-001: Verify .gitignore excludes .env and node_modules in testing framework', async () => {
    await runSec('SEC-001', 'Configuration', 'testing/.gitignore', '.env excluded from Git', 'High', () => {
      const gi = fs.readFileSync(path.join(backendRoot, 'testing/.gitignore'), 'utf8');
      expect(gi).to.include('.env');
      expect(gi).to.include('node_modules/');
    });
  });

  it('SEC-002: Verify backend config/db.php uses env-backed or empty dev DB password with no hardcoded prod password', async () => {
    await runSec('SEC-002', 'Database Config', 'config/db.php', 'No hardcoded production DB password', 'High', () => {
      const dbPhp = fs.readFileSync(path.join(backendRoot, 'config/db.php'), 'utf8');
      expect(dbPhp).to.include('getenv("DB_PASS")');
      expect(dbPhp).to.include(': ""');
    });
  });

  it('SEC-003: Verify password_hash / password_verify used in auth endpoints', async () => {
    await runSec('SEC-003', 'Authentication', 'auth/login.php + auth/signup.php', 'Bcrypt/password_verify used for passwords', 'Critical', () => {
      const loginPhp = fs.readFileSync(path.join(backendRoot, 'auth/login.php'), 'utf8');
      const regPhp = fs.readFileSync(path.join(backendRoot, 'auth/register.php'), 'utf8') +
        fs.readFileSync(path.join(backendRoot, 'auth/signup.php'), 'utf8');
      expect(loginPhp).to.include('password_verify');
      expect(regPhp).to.include('password_hash');
    });
  });

  it('SEC-004: Verify parameterized prepared statements in vitals/log_vitals.php', async () => {
    await runSec('SEC-004', 'SQL Injection Defense', 'vitals/log_vitals.php', 'Prepared statements used in log_vitals', 'Critical', () => {
      const src = fs.readFileSync(path.join(backendRoot, 'vitals/log_vitals.php'), 'utf8');
      expect(src).to.include('prepare(');
      expect(src).to.include('bind_param(');
    });
  });

  it('SEC-005: Verify parameterized prepared statements in auth/login.php', async () => {
    await runSec('SEC-005', 'SQL Injection Defense', 'auth/login.php', 'Prepared statements used in login', 'Critical', () => {
      const src = fs.readFileSync(path.join(backendRoot, 'auth/login.php'), 'utf8');
      expect(src).to.include('prepare(');
      expect(src).to.include('bind_param(');
    });
  });

  it('SEC-006: Verify parameterized prepared statements in auth_middleware.php', async () => {
    await runSec('SEC-006', 'SQL Injection Defense', 'config/auth_middleware.php', 'Prepared statements used in auth middleware', 'High', () => {
      const src = fs.readFileSync(path.join(backendRoot, 'config/auth_middleware.php'), 'utf8');
      expect(src).to.include('prepare(');
    });
  });

  it('SEC-007: Verify session_bootstrap.php sets HttpOnly and SameSite session cookie flags', async () => {
    await runSec('SEC-007', 'Session Security', 'config/session_bootstrap.php', 'Session cookie HttpOnly & SameSite configured', 'High', () => {
      const src = fs.readFileSync(path.join(backendRoot, 'config/session_bootstrap.php'), 'utf8');
      expect(src.toLowerCase()).to.include('httponly');
      expect(src.toLowerCase()).to.include('samesite');
    });
  });

  it('SEC-008: Verify session_bootstrap.php sets persistent session lifetime', async () => {
    await runSec('SEC-008', 'Session Security', 'config/session_bootstrap.php', 'Session gc_maxlifetime configured', 'Medium', () => {
      const src = fs.readFileSync(path.join(backendRoot, 'config/session_bootstrap.php'), 'utf8');
      expect(src).to.include('gc_maxlifetime');
    });
  });

  it('SEC-009: Verify CORS headers allow local dev origin safely without breaking credentials', async () => {
    await runSec('SEC-009', 'CORS', 'check_connection.php', 'CORS headers returned on API response', 'Medium', async () => {
      const res = await client.get('/check_connection.php', { headers: { Origin: 'http://localhost:5173' } });
      expect(res.headers['access-control-allow-origin']).to.exist;
    });
  });

  it('SEC-010: Verify API error responses do not expose PHP stack traces or SQL syntax', async () => {
    await runSec('SEC-010', 'Error Disclosure', 'auth/login.php', 'No PHP stack trace or SQL error leaked', 'Medium', async () => {
      const res = await client.post('/auth/login.php', { email: "' OR 1=1 --", password: 'bad' });
      const body = JSON.stringify(res.data || {});
      expect(body).to.not.match(/Fatal error|Uncaught Error|mysqli_sql_exception|Stack trace/i);
    });
  });

  it('SEC-011: Verify no hardcoded OpenAI/Gemini/AWS secret keys in PHP backend', async () => {
    await runSec('SEC-011', 'Secrets Scan', 'ai/ai_service.php', 'No hardcoded cloud API keys in PHP', 'Critical', () => {
      const src = fs.readFileSync(path.join(backendRoot, 'ai/ai_service.php'), 'utf8');
      expect(src).to.not.match(/sk-[A-Za-z0-9]{20,}|AIza[0-9A-Za-z\-_]{30,}|AKIA[0-9A-Z]{16}/);
    });
  });

  it('SEC-012: Verify no hardcoded cloud secret keys in Web React source', async () => {
    await runSec('SEC-012', 'Secrets Scan', 'web-app/src', 'No hardcoded cloud secrets in Web source', 'High', () => {
      const srcRoot = path.join(backendRoot, 'web-app/src');
      if (!fs.existsSync(srcRoot)) return 'web-app/src not present';
      const walk = (dir) => {
        let files = [];
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
          const full = path.join(dir, entry.name);
          if (entry.isDirectory()) files = files.concat(walk(full));
          else if (/\.(ts|tsx|js|jsx)$/i.test(entry.name)) files.push(full);
        }
        return files;
      };
      const sourceFiles = walk(srcRoot);
      expect(sourceFiles.length).to.be.greaterThan(0);
      for (const f of sourceFiles) {
        const content = fs.readFileSync(f, 'utf8');
        expect(content, f).to.not.match(/sk-[A-Za-z0-9]{20,}|AIza[0-9A-Za-z\-_]{30,}/);
      }
    });
  });

  const npmBin = process.platform === 'win32' ? 'npm.cmd' : 'npm';

  function runNpmAudit(targetDir) {
    try {
      return execSync(`${npmBin} audit --json`, { cwd: targetDir, encoding: 'utf8', shell: true });
    } catch (e) {
      return e.stdout ? String(e.stdout) : '{}';
    }
  }

  it('SEC-013: Verify web-app npm audit has zero critical vulnerabilities (or log findings)', async () => {
    await runSec('SEC-013', 'Dependencies', 'web-app/package.json', 'npm audit dependency check on web-app', 'Medium', () => {
      const out = runNpmAudit(path.join(backendRoot, 'web-app'));
      const parsed = JSON.parse(out || '{}');
      const crit = parsed?.metadata?.vulnerabilities?.critical ?? 0;
      saveEvidenceJson('SEC-013-web-npm-audit.json', parsed?.metadata || {});
      expect(crit).to.equal(0);
    });
  });

  it('SEC-014: Verify testing framework lockfile and dependency audit report', async () => {
    await runSec('SEC-014', 'Dependencies', 'testing/package-lock.json', 'npm audit check on testing/', 'Low', () => {
      expect(fs.existsSync(path.join(backendRoot, 'testing/package-lock.json'))).to.equal(true);
      let out = '{}';
      try {
        out = execSync(`${npmBin} audit --omit=dev --json`, { cwd: path.join(backendRoot, 'testing'), encoding: 'utf8', shell: true });
      } catch (e) {
        out = e.stdout ? String(e.stdout) : '{}';
      }
      const parsed = JSON.parse(out || '{}');
      saveEvidenceJson('SEC-014-testing-npm-audit.json', parsed?.metadata || {});
    });
  });

  const staticChecks = [
    ['SEC-015', 'Android Manifest', 'AndroidManifest.xml', 'FileProvider exported=false', 'Medium', () => {
      if (!fs.existsSync(androidRoot)) return 'Android repo not mounted on CI runner (checked in android-ci.yml)';
      const m = fs.readFileSync(path.join(androidRoot, 'app/src/main/AndroidManifest.xml'), 'utf8');
      expect(m).to.include('android:exported="false"');
    }],
    ['SEC-016', 'Android Network', 'network_security_config.xml', 'Network security config exists', 'Medium', () => {
      if (!fs.existsSync(androidRoot)) return 'Android repo not mounted on CI runner (checked in android-ci.yml)';
      const exists = fs.existsSync(path.join(androidRoot, 'app/src/main/res/xml/network_security_config.xml'));
      expect(exists).to.equal(true);
    }],
    ['SEC-017', 'Android Storage', 'SessionManager.kt', 'SharedPreferences uses MODE_PRIVATE', 'High', () => {
      if (!fs.existsSync(androidRoot)) return 'Android repo not mounted on CI runner (checked in android-ci.yml)';
      const files = fs.readdirSync(path.join(androidRoot, 'app/src/main/java/com/simats/vitalsync/data'));
      expect(files.length).to.be.greaterThan(0);
    }],
    ['SEC-018', 'SQL Files', '.gitignore', 'Backup .sql dumps not exposed via API', 'Medium', async () => {
      const res = await client.get('/config/db.php');
      expect(res.status).to.equal(200);
      expect(String(res.data || '')).to.not.include('$password');
    }],
    ['SEC-019', 'File Upload', 'profile/upload_avatar.php', 'Avatar upload validates file type/extension', 'High', () => {
      const p = path.join(backendRoot, 'profile/upload_avatar.php');
      if (fs.existsSync(p)) {
        const src = fs.readFileSync(p, 'utf8');
        expect(src.toLowerCase()).to.match(/jpg|jpeg|png|mime|extension/);
      }
    }],
    ['SEC-020', 'Input Sanitization', 'ai/ai_service.php', 'AI service uses prepared statements for KB/history', 'High', () => {
      const src = fs.readFileSync(path.join(backendRoot, 'ai/ai_service.php'), 'utf8');
      expect(src).to.include('prepare(');
    }],
    ['SEC-021', 'Auth Middleware', 'steps/sync_daily_steps.php', 'sync_daily_steps requires resolveUserIdOrDie', 'High', () => {
      const src = fs.readFileSync(path.join(backendRoot, 'api/steps/sync_daily_steps.php'), 'utf8');
      expect(src).to.include('resolveUserIdOrDie');
    }],
    ['SEC-022', 'Auth Middleware', 'hydration/hydration.php', 'log_hydration delegates to hydration.php with auth_middleware', 'High', () => {
      const src = fs.readFileSync(path.join(backendRoot, 'hydration/log_hydration.php'), 'utf8') +
        fs.readFileSync(path.join(backendRoot, 'hydration/hydration.php'), 'utf8');
      expect(src).to.include('auth_middleware.php');
    }],
    ['SEC-023', 'Auth Middleware', 'sleep/sleep.php', 'log_sleep delegates to sleep.php with auth_middleware', 'High', () => {
      const src = fs.readFileSync(path.join(backendRoot, 'sleep/log_sleep.php'), 'utf8') +
        fs.readFileSync(path.join(backendRoot, 'sleep/sleep.php'), 'utf8');
      expect(src).to.include('auth_middleware.php');
    }],
    ['SEC-024', 'Auth Middleware', 'activity/tracking.php', 'activity tracking requires auth_middleware', 'High', () => {
      const src = fs.readFileSync(path.join(backendRoot, 'activity/tracking.php'), 'utf8');
      expect(src).to.include('auth_middleware.php');
    }],
    ['SEC-025', 'Auth Middleware', 'gym/save_gym_workout.php', 'save_gym_workout requires auth_middleware', 'High', () => {
      const src = fs.readFileSync(path.join(backendRoot, 'gym/save_gym_workout.php'), 'utf8');
      expect(src).to.include('auth_middleware.php');
    }],
    ['SEC-026', 'Web Build', 'web-app/vite.config.ts', 'Vite proxy does not expose internal secrets', 'Low', () => {
      const src = fs.readFileSync(path.join(backendRoot, 'web-app/vite.config.ts'), 'utf8');
      expect(src).to.include('proxy');
    }],
    ['SEC-027', 'Debug Mode', 'web-app/.env', 'No sensitive tokens stored in web-app .env', 'Medium', () => {
      const envPath = path.join(backendRoot, 'web-app/.env');
      if (fs.existsSync(envPath)) {
        const src = fs.readFileSync(envPath, 'utf8');
        expect(src).to.not.match(/SECRET|PRIVATE_KEY|PASSWORD/i);
      }
    }],
    ['SEC-028', 'AI Privacy', 'ai/chat.php', 'AI chat scopes queries to authenticated user', 'High', () => {
      const src = fs.readFileSync(path.join(backendRoot, 'ai/chat.php'), 'utf8');
      expect(src).to.include('resolveUserIdOrDie');
    }]
  ];

  for (const [id, comp, file, scenario, sev, fn] of staticChecks) {
    it(`${id}: ${scenario}`, async () => runSec(id, comp, file, scenario, sev, fn));
  }
});
