const { BasePage, By } = require('./BasePage');
const { waitForVisible } = require('../../utilities/selenium-driver');

class AuthPage extends BasePage {
  async openLogin() {
    await this.open('/login');
    await waitForVisible(this.driver, By.css('input[type="email"]'));
  }

  async openSignUp() {
    await this.open('/signup');
    await waitForVisible(this.driver, By.css('input[type="email"]'));
  }

  async openForgotPassword() {
    await this.open('/forgot-password');
    await this.waitForText('Reset', 8000).catch(() => {});
  }

  async openOnboarding() {
    await this.open('/onboarding');
  }

  async fillAndSubmitLogin(email, password) {
    const emailInput = await waitForVisible(this.driver, By.css('input[type="email"]'));
    const passInput = await waitForVisible(this.driver, By.css('input[type="password"], input[type="text"]'));
    await emailInput.clear();
    await emailInput.sendKeys(email);
    await passInput.clear();
    await passInput.sendKeys(password);
    const submitBtn = await waitForVisible(this.driver, By.css('button[type="submit"]'));
    await submitBtn.click();
  }

  async togglePasswordVisibility() {
    const toggleBtn = await this.driver.findElement(
      By.css('button[aria-label*="password" i], button[aria-label*="Show" i], form button[type="button"]')
    );
    await toggleBtn.click();
  }
}

module.exports = { AuthPage };
