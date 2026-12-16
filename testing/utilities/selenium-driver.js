const path = require('path');
const fs = require('fs');
const { Builder, By, until } = require('selenium-webdriver');
const chrome = require('selenium-webdriver/chrome');
const edge = require('selenium-webdriver/edge');
const firefox = require('selenium-webdriver/firefox');
const { config } = require('../config/env');

const SCREENSHOT_DIR = path.resolve(__dirname, '../reports/screenshots/web');

async function createWebDriver(browserOverride = null, viewport = { width: 1366, height: 768 }) {
  const browser = (browserOverride || config.browser || 'chrome').toLowerCase();
  let builder = new Builder();

  if (browser === 'edge') {
    const opts = new edge.Options();
    if (config.headless) opts.addArguments('--headless=new', '--disable-gpu', '--no-sandbox', '--disable-dev-shm-usage');
    opts.addArguments(`--window-size=${viewport.width},${viewport.height}`);
    builder = builder.forBrowser('MicrosoftEdge').setEdgeOptions(opts);
  } else if (browser === 'firefox') {
    const opts = new firefox.Options();
    if (config.headless) opts.addArguments('-headless');
    opts.addArguments(`--width=${viewport.width}`, `--height=${viewport.height}`);
    builder = builder.forBrowser('firefox').setFirefoxOptions(opts);
  } else {
    const opts = new chrome.Options();
    if (config.headless) opts.addArguments('--headless=new', '--disable-gpu', '--no-sandbox', '--disable-dev-shm-usage');
    opts.addArguments(`--window-size=${viewport.width},${viewport.height}`);
    builder = builder.forBrowser('chrome').setChromeOptions(opts);
  }

  const driver = await builder.build();
  await driver.manage().setTimeouts({ implicit: 0, pageLoad: config.timeout, script: config.timeout });
  return driver;
}

async function captureWebScreenshot(driver, fileName) {
  if (!fs.existsSync(SCREENSHOT_DIR)) fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
  const target = path.join(SCREENSHOT_DIR, fileName);
  const b64 = await driver.takeScreenshot();
  fs.writeFileSync(target, b64, 'base64');
  return `reports/screenshots/web/${fileName}`;
}

async function waitForVisible(driver, locator, timeoutMs = 12000) {
  const el = await driver.wait(until.elementLocated(locator), timeoutMs);
  await driver.wait(until.elementIsVisible(el), timeoutMs);
  return el;
}

module.exports = { createWebDriver, captureWebScreenshot, waitForVisible, By, until };
