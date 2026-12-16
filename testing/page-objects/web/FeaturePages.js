const { BasePage, By } = require('./BasePage');

class FeaturePages extends BasePage {
  async openAndVerifyRoute(routePath, expectedText) {
    await this.open(routePath);
    if (expectedText) {
      await this.waitForText(expectedText, 10000);
    }
    const url = await this.getCurrentUrl();
    const bodyText = await this.getBodyText();
    return { url, bodyText };
  }

  async countVisibleButtons() {
    const btns = await this.driver.findElements(By.css('button'));
    let visible = 0;
    for (const b of btns) {
      if (await b.isDisplayed()) visible++;
    }
    return visible;
  }
}

module.exports = { FeaturePages };
