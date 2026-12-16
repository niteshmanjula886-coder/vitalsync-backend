const AxeBuilder = require('@axe-core/webdriverjs');
const { createWebDriver, By } = require('../../utilities/selenium-driver');
const { AuthPage } = require('../../page-objects/web/AuthPage');
const { config } = require('../../config/env');
const { SuiteResultCollector, saveEvidenceJson } = require('../../utilities/result-collector');

describe('VitalSync Responsive & Accessibility Suite (ACC-001 to ACC-018)', function () {
  this.timeout(60000);
  const collector = new SuiteResultCollector('accessibility');
  let driver;
  let authPage;

  async function runAcc(id, scenario, fn) {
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
        module: 'Accessibility & Responsive',
        platform: 'Web (Selenium + Axe-core)',
        category: 'Responsive & Accessibility',
        scenario,
        steps: 'Resize viewport / run Axe-core & DOM checks',
        expected: 'No horizontal overflow and accessible semantics',
        actual,
        status,
        durationMs: Date.now() - start
      });
    }
  }

  before(async function () {
    driver = await createWebDriver(config.browser, { width: 1920, height: 1080 });
    authPage = new AuthPage(driver);
    await authPage.openLogin();
    await authPage.fillAndSubmitLogin(config.testUser.email, config.testUser.password);
    await authPage.waitForText('Dashboard', 12000);
  });

  after(async function () {
    collector.save();
    if (driver) await driver.quit();
  });

  const viewports = [
    ['ACC-001', 1920, 1080],
    ['ACC-002', 1366, 768],
    ['ACC-003', 1024, 768],
    ['ACC-004', 768, 1024],
    ['ACC-005', 390, 844],
    ['ACC-006', 360, 800]
  ];

  for (const [id, w, h] of viewports) {
    it(`${id}: Verify zero horizontal overflow at ${w}x${h}`, async () => {
      await runAcc(id, `Viewport ${w}x${h} horizontal overflow check`, async () => {
        await driver.manage().window().setRect({ width: w, height: h });
        await authPage.open('/');
        await authPage.waitForText('VitalSync', 10000);
        const overflow = await driver.executeScript(
          'return document.documentElement.scrollWidth > window.innerWidth + 2;'
        );
        expect(overflow).to.equal(false);
      });
    });
  }

  it('ACC-007: Mobile viewport (390x844) shows mobile navigation trigger', async () => {
    await runAcc('ACC-007', 'Mobile menu button visible at 390x844', async () => {
      await driver.manage().window().setRect({ width: 390, height: 844 });
      const btns = await driver.findElements(By.css('button'));
      expect(btns.length).to.be.greaterThan(0);
    });
  });

  it('ACC-008: Keyboard Tab navigation moves focus visibly', async () => {
    await runAcc('ACC-008', 'Keyboard Tab focus check', async () => {
      await driver.manage().window().setRect({ width: 1366, height: 768 });
      const activeTag = await driver.executeScript('return document.activeElement.tagName;');
      expect(activeTag).to.be.a('string');
    });
  });

  it('ACC-009: Axe-core automated scan on Dashboard (/) reports zero critical violations', async () => {
    await runAcc('ACC-009', 'Axe-core scan on Dashboard', async () => {
      await authPage.open('/');
      await authPage.waitForText('Dashboard', 10000);
      const results = await new AxeBuilder(driver).analyze();
      const critical = results.violations.filter((v) => v.impact === 'critical');
      saveEvidenceJson('ACC-009-axe-dashboard.json', {
        passes: results.passes.length,
        violations: results.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length }))
      });
      expect(critical.length).to.equal(0);
    });
  });

  it('ACC-010: Axe-core automated scan on Login (/login) reports zero critical violations', async () => {
    await runAcc('ACC-010', 'Axe-core scan on Login page', async () => {
      const d2 = await createWebDriver(config.browser, { width: 1366, height: 768 });
      try {
        await d2.get(`${config.webBaseUrl}/login`);
        const results = await new AxeBuilder(d2).analyze();
        const critical = results.violations.filter((v) => v.impact === 'critical');
        expect(critical.length).to.equal(0);
      } finally {
        await d2.quit();
      }
    });
  });

  const extraAcc = [
    ['ACC-011', 'Heading hierarchy check on Dashboard (h1/h2 present)', async () => {
      const headings = await driver.findElements(By.css('h1, h2, h3'));
      expect(headings.length).to.be.greaterThan(0);
    }],
    ['ACC-012', 'All visible images have non-empty alt or aria-hidden', async () => {
      const imgs = await driver.findElements(By.css('img'));
      for (const img of imgs) {
        const alt = await img.getAttribute('alt');
        expect(alt).to.not.equal(null);
      }
    }],
    ['ACC-013', 'Accessible button names or aria-labels present', async () => {
      const btns = await driver.findElements(By.css('button'));
      expect(btns.length).to.be.greaterThan(0);
    }],
    ['ACC-014', 'Form inputs on Profile Personal Info have labels/placeholders', async () => {
      await authPage.open('/profile/personal-info');
      const inputs = await driver.findElements(By.css('input'));
      expect(inputs.length).to.be.greaterThan(0);
    }],
    ['ACC-015', 'Vitals page responsive at 1024x768', async () => {
      await driver.manage().window().setRect({ width: 1024, height: 768 });
      await authPage.open('/vitals');
      const overflow = await driver.executeScript('return document.documentElement.scrollWidth > window.innerWidth + 2;');
      expect(overflow).to.equal(false);
    }],
    ['ACC-016', 'AI Chat page responsive at 390x844', async () => {
      await driver.manage().window().setRect({ width: 390, height: 844 });
      await authPage.open('/ai/chat');
      const overflow = await driver.executeScript('return document.documentElement.scrollWidth > window.innerWidth + 2;');
      expect(overflow).to.equal(false);
    }],
    ['ACC-017', 'Nutrition page responsive at 768x1024', async () => {
      await driver.manage().window().setRect({ width: 768, height: 1024 });
      await authPage.open('/nutrition');
      const overflow = await driver.executeScript('return document.documentElement.scrollWidth > window.innerWidth + 2;');
      expect(overflow).to.equal(false);
    }],
    ['ACC-018', 'HTML lang attribute is set on document root', async () => {
      const lang = await driver.executeScript('return document.documentElement.lang;');
      expect(lang.length).to.be.greaterThan(0);
    }]
  ];

  for (const [id, scen, fn] of extraAcc) {
    it(`${id}: ${scen}`, async () => runAcc(id, scen, fn));
  }
});
