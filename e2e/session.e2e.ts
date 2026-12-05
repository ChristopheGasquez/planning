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
  // authGuard then guestGuard: the session is checked once
  expect(api.requests.map(({ method, path }) => `${method} ${path}`)).toEqual([
    'GET /auth/me',
    'POST /auth/refresh',
  ]);
});

test('A7 logout: back to /welcome without checking the session again', async ({ page, api }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Mes plannings' })).toBeVisible();

  await page.getByRole('button', { name: 'Compte : Parent' }).click();
  await page.getByRole('menuitem', { name: 'Se déconnecter' }).click();

  await expect(page).toHaveURL('/welcome');
  expect(api.requests.map(({ method, path }) => `${method} ${path}`)).toEqual([
    'GET /auth/me',
    'GET /plannings',
    'POST /auth/logout',
  ]);
});
