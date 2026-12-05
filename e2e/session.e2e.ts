import { ADMIN_URL, APP_URL } from './fake-api';
import { expect, test } from './fixtures';

test('A1 signed out: welcome page with the admin links', async ({ page, api }) => {
  api.user = null;

  await page.goto('/');

  await expect(page).toHaveURL('/welcome');
  await expect(page.getByRole('link', { name: 'Se connecter' })).toHaveAttribute(
    'href',
    `${ADMIN_URL}/auth/login?returnUrl=${encodeURIComponent(`${APP_URL}/`)}`,
  );
  await expect(page.getByRole('link', { name: 'Créer un compte' })).toHaveAttribute(
    'href',
    `${ADMIN_URL}/auth/register`,
  );
});
