# Appium Android Testing Guide

- Uses `appium` + `UiAutomator2` + `webdriverio` (`wdio.conf.js`) and Page Objects in `page-objects/android/`.
- Build debug APK first: `gradlew.bat assembleDebug`.
- Attach an Android emulator or physical USB debugging device (`adb devices`), start Appium (`npx appium --port 4723`), then run `npm run test:android`.
- If no ADB device/emulator is attached, `AND-001`..`AND-085` are automatically recorded as `BLOCKED` without fabricating results.
