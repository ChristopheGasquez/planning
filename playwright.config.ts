import { defineConfig, devices } from '@playwright/test';

import { APP_PORT, APP_URL } from './e2e/fake-api';

const ci = !!process.env['CI'];
// Playwright ships no browser for macOS 13: locally the tests run in the installed Google Chrome
const localChrome = ci ? {} : { channel: 'chrome' };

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
  projects: [{ name: 'desktop', use: { ...devices['Desktop Chrome'], ...localChrome } }],
  // The production build, not ng serve: build first (npm run build)
  webServer: {
    command: `npx serve --single --no-clipboard --listen ${APP_PORT} dist/planning/browser`,
    url: APP_URL,
    reuseExistingServer: !ci,
  },
});
