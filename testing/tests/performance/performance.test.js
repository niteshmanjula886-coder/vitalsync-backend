const fs = require('fs');
const path = require('path');
const autocannon = require('autocannon');
const { config } = require('../../config/env');
const { SuiteResultCollector } = require('../../utilities/result-collector');

describe('VitalSync Backend Performance & Load Suite (PERF-001 to PERF-016)', function () {
  this.timeout(120000);
  const collector = new SuiteResultCollector('performance');
  const perfRecords = [];
  const email = encodeURIComponent(config.testUser.email);

  function runLoad(urlPath, { connections = 2, duration = 2 } = {}) {
    return new Promise((resolve, reject) => {
      const inst = autocannon({
        url: `${config.apiBaseUrl}${urlPath}`,
        connections,
        duration,
        timeout: 10
      }, (err, res) => {
        if (err) return reject(err);
        resolve(res);
      });
      autocannon.track(inst, { renderProgressBar: false });
    });
  }

  async function runPerfCase(id, module, scenario, urlPath, opts = { connections: 2, duration: 2, maxP95Ms: 2500 }) {
    const start = Date.now();
    let status = 'PASSED';
    let actual = '';
    try {
      const res = await runLoad(urlPath, opts);
      const total = res.requests.total || 0;
      const errors = (res.errors || 0) + (res.non2xx || 0);
      const errPct = total > 0 ? Math.round((errors / total) * 10000) / 100 : 0;
      const metric = {
        id,
        scenario,
        url: urlPath,
        connections: opts.connections,
        durationSec: opts.duration,
        totalRequests: total,
        successfulRequests: Math.max(0, total - errors),
        failedRequests: errors,
        errorPercent: errPct,
        rps: res.requests.average,
        avgLatencyMs: res.latency.average,
        minLatencyMs: res.latency.min,
        maxLatencyMs: res.latency.max,
        p50Ms: res.latency.p50,
        p95Ms: res.latency.p97_5 ?? res.latency.p90,
        p99Ms: res.latency.p99,
        throughputBytesPerSec: res.throughput.average
      };
      perfRecords.push(metric);
      actual = `RPS=${metric.rps}, Avg=${metric.avgLatencyMs}ms, P99=${metric.p99Ms}ms, Err=${errPct}%`;
      expect(total).to.be.greaterThan(0);
      expect(errPct).to.be.at.most(5);
      expect(metric.avgLatencyMs).to.be.below(opts.maxP95Ms || 2500);
    } catch (err) {
      status = 'FAILED';
      actual = err.message;
      throw err;
    } finally {
      collector.record({
        id,
        module,
        platform: 'Backend API',
        category: 'Performance & Load',
        scenario,
        testData: `connections=${opts.connections}, duration=${opts.duration}s`,
        steps: `Autocannon bounded load test on ${urlPath}`,
        expected: `Error rate <= 5%, avg latency < ${opts.maxP95Ms || 2500}ms`,
        actual,
        status,
        durationMs: Date.now() - start,
        evidencePath: 'reports/performance/performance-metrics.json'
      });
    }
  }

  after(function () {
    collector.save();
    const outPath = path.resolve(__dirname, '../../reports/performance/performance-metrics.json');
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, JSON.stringify({ generatedAt: new Date().toISOString(), metrics: perfRecords }, null, 2));
  });

  const cases = [
    ['PERF-001', 'Health', 'Cold-start health endpoint single connection', '/check_connection.php', { connections: 1, duration: 2 }],
    ['PERF-002', 'Health', 'Warm health endpoint 3 concurrent connections', '/check_connection.php', { connections: 3, duration: 2 }],
    ['PERF-003', 'Vitals', 'Vitals summary endpoint single connection', `/vitals/summary.php?email=${email}`, { connections: 1, duration: 2 }],
    ['PERF-004', 'Vitals', 'Vitals summary endpoint 3 concurrent connections', `/vitals/summary.php?email=${email}`, { connections: 3, duration: 2 }],
    ['PERF-005', 'Hydration', 'Hydration summary endpoint load', `/hydration/hydration.php?email=${email}`, { connections: 2, duration: 2 }],
    ['PERF-006', 'Activity', 'Activity summary endpoint load', `/activity/summary.php?email=${email}`, { connections: 2, duration: 2 }],
    ['PERF-007', 'Sleep', 'Sleep summary endpoint load', `/sleep/sleep.php?email=${email}`, { connections: 2, duration: 2 }],
    ['PERF-008', 'Gym', 'Gym exercises large catalog serialization', '/gym/exercises.php', { connections: 2, duration: 2 }],
    ['PERF-009', 'Nutrition', 'Nutrition search response time ("rice")', '/nutrition/foods.php?q=rice', { connections: 2, duration: 2 }],
    ['PERF-010', 'Nutrition', 'Nutrition filtered pagination ("chicken", limit=10)', '/nutrition/foods.php?q=chicken&limit=10', { connections: 2, duration: 2 }],
    ['PERF-011', 'Reports', 'Weekly health report aggregation latency', `/reports/weekly_report.php?email=${email}`, { connections: 1, duration: 4, maxP95Ms: 6000 }],
    ['PERF-012', 'AI', 'AI daily insights endpoint latency', `/ai/daily_insights.php?email=${email}`, { connections: 2, duration: 2 }],
    ['PERF-013', 'Profile', 'Profile retrieval endpoint latency', `/auth/profile.php?email=${email}`, { connections: 2, duration: 2 }],
    ['PERF-014', 'Vitals', 'Vitals readings list retrieval latency', `/vitals/readings.php?email=${email}`, { connections: 2, duration: 2 }],
    ['PERF-015', 'Health', 'Controlled concurrency step-up (5 connections)', '/check_connection.php', { connections: 5, duration: 2 }],
    ['PERF-016', 'Health', 'Post-workload recovery single connection check', '/check_connection.php', { connections: 1, duration: 2 }]
  ];

  for (const [id, mod, scen, urlPath, opts] of cases) {
    it(`${id}: ${scen}`, async () => runPerfCase(id, mod, scen, urlPath, opts));
  }
});
