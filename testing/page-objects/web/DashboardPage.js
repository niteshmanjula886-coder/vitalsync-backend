const { BasePage, By } = require('./BasePage');
const { waitForVisible } = require('../../utilities/selenium-driver');

class DashboardPage extends BasePage {
  async waitUntilDashboardReady() {
    await this.waitForText('Dashboard', 12000);
  }

  async navigateSidebar(linkTextOrHref) {
    const links = await this.driver.findElements(By.css('nav a, aside a'));
    for (const link of links) {
      const href = (await link.getAttribute('href')) || '';
      const text = (await link.getText()) || '';
      if (href.endsWith(linkTextOrHref) || text.toLowerCase().includes(linkTextOrHref.toLowerCase())) {
        await link.click();
        return true;
      }
    }
    return false;
  }

  async clickButtonByText(label) {
    const buttons = await this.driver.findElements(By.css('button'));
    for (const btn of buttons) {
      const txt = (await btn.getText()).trim();
      if (txt.toLowerCase().includes(label.toLowerCase())) {
        await this.driver.executeScript('arguments[0].scrollIntoView({block:"center"});', btn);
        await this.driver.executeScript('arguments[0].click();', btn);
        return true;
      }
    }
    return false;
  }

  async toggleTheme() {
    const btn = await waitForVisible(
      this.driver,
      By.css('button[aria-label="Toggle color theme"]')
    );
    await this.driver.executeScript('arguments[0].scrollIntoView({block:"center"});', btn);
    await this.driver.executeScript('arguments[0].click();', btn);
  }
}

module.exports = { DashboardPage };
