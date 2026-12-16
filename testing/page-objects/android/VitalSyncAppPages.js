const { BaseAndroidPage } = require('./BaseAndroidPage');

class VitalSyncAppPages extends BaseAndroidPage {
  async login(email, password) {
    const emailField = await this.driver.$('android=new UiSelector().className("android.widget.EditText").instance(0)');
    await emailField.waitForDisplayed({ timeout: 10000 });
    await emailField.setValue(email);
    const passField = await this.driver.$('android=new UiSelector().className("android.widget.EditText").instance(1)');
    await passField.setValue(password);
    await this.tapText('Sign In');
  }

  async openBottomTab(tabLabel) {
    await this.tapText(tabLabel);
  }
}

module.exports = { VitalSyncAppPages };
