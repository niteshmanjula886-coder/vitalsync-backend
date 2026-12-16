const { By, until } = require('selenium-webdriver');
const { config } = require('../../config/env');
const { captureWebScreenshot, waitForVisible } = require('../../utilities/selenium-driver');

class BasePage {
  constructor(driver) {
    this.driver = driver;
    this.baseUrl = config.webBaseUrl;
  }

  async open(routePath = '/') {
    await this.driver.get(`${this.baseUrl}${routePath}`);
    await this.driver.wait(
      async () => (await this.driver.executeScript('return document.readyState')) === 'complete',
      config.timeout
    );
    await this.driver.wait(async () => {
      try {
        return await this.driver.executeScript(
          `const txt = (document.body && document.body.innerText || '').trim();
           const busy = document.querySelector('[aria-busy="true"]');
           return txt.length > 0 && !txt.includes('Syncing your VitalSync session') && !busy;`
        );
      } catch {
        return false;
      }
    }, 12000).catch(() => {});
  }

  async getTitle() {
    return this.driver.getTitle();
  }

  async getCurrentUrl() {
    return this.driver.getCurrentUrl();
  }

  async getBodyText() {
    const body = await waitForVisible(this.driver, By.tagName('body'));
    return body.getText();
  }

  async waitForText(text, timeoutMs = 10000) {
    await this.driver.wait(async () => {
      try {
        const bodyText = await this.driver.findElement(By.tagName('body')).getText();
        return bodyText.toLowerCase().includes(text.toLowerCase());
      } catch {
        return false;
      }
    }, timeoutMs);
  }

  async screenshot(name) {
    return captureWebScreenshot(this.driver, name);
  }
}

module.exports = { BasePage, By, until };
