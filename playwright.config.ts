import { defineConfig, devices } from '@playwright/test';

import { APP_PORT, APP_URL } from './e2e/fake-api';

const ci = !!process.env['CI'];
// Playwright ships no browser for macOS 13: locally every project runs in the installed Google
// Chrome (the phone and tablet emulated in it), WebKit in CI only
const localChrome = ci ? {} : { browserName: 'chromium' as const, channel: 'chrome' };

export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.e2e.ts',
  fullyParallel: true,
  forbidOnly: ci,
  reporter: ci ? [['github'], ['html', { open: 'never' }]] : 'list',
  globalSetup: './e2e/global-setup.ts',
  use: {
    baseURL: APP_URL,
    locale: 'fr-FR',
    colorScheme: 'light',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'desktop',
      use: { ...devices['Desktop Chrome'], ...localChrome },
      grepInvert: /@mobile|@tablet/,
    },
    // One day shown below 600 px, three below 1024 px
    { name: 'mobile', use: { ...devices['iPhone 15'], ...localChrome }, grep: /@mobile/ },
    { name: 'tablet', use: { ...devices['iPad (gen 7)'], ...localChrome }, grep: /@tablet/ },
  ],
  // The production build, not ng serve: build first (npm run build)
  webServer: {
    command: `npx serve --single --no-clipboard --listen ${APP_PORT} dist/planning/browser`,
    url: APP_URL,
    reuseExistingServer: !ci,
  },
});
