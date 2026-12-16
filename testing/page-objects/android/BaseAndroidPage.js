class BaseAndroidPage {
  constructor(driver) {
    this.driver = driver;
  }

  async findByText(text) {
    return this.driver.$(`android=new UiSelector().textContains("${text}")`);
  }

  async findByContentDesc(desc) {
    return this.driver.$(`~${desc}`);
  }

  async tapText(text) {
    const el = await this.findByText(text);
    await el.waitForDisplayed({ timeout: 10000 });
    await el.click();
  }
}

module.exports = { BaseAndroidPage };
