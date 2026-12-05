import { test as base } from '@playwright/test';

import { FakeApi } from './fake-api';

export { expect } from '@playwright/test';

// Every test gets its own fake API, installed before the page loads
export const test = base.extend<{ api: FakeApi }>({
  api: [
    async ({ page }, use) => {
      const api = new FakeApi();
      await api.install(page);
      await use(api);
    },
    { auto: true },
  ],
});
