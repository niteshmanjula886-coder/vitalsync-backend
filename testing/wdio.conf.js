require('dotenv').config();

exports.config = {
  runner: 'local',
  hostname: '127.0.0.1',
  port: 4723,
  path: '/',
  specs: ['./tests/android/**/*.test.js'],
  maxInstances: 1,
  capabilities: [
    {
      platformName: 'Android',
      'appium:automationName': 'UiAutomator2',
      'appium:deviceName': process.env.ANDROID_DEVICE_NAME || 'Android Emulator',
      'appium:platformVersion': process.env.ANDROID_PLATFORM_VERSION || '14',
      'appium:app': process.env.ANDROID_APP_PATH,
      'appium:appPackage': process.env.ANDROID_PACKAGE || 'com.simats.vitalsync',
      'appium:appActivity': process.env.ANDROID_ACTIVITY || '.MainActivity',
      'appium:noReset': false,
      'appium:newCommandTimeout': 180
    }
  ],
  logLevel: 'warn',
  bail: 0,
  waitforTimeout: 15000,
  connectionRetryTimeout: 60000,
  connectionRetryCount: 1,
  framework: 'mocha',
  reporters: ['spec'],
  mochaOpts: {
    ui: 'bdd',
    timeout: 60000
  }
};
