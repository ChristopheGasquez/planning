import { ADMIN_URL, APP_URL } from './fake-api';
import { expect, test, toasts } from './fixtures';
import { lucasWeek } from './seeds';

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
  expect(api.calls).toEqual(['GET /auth/me', 'POST /auth/refresh']);
});

test.describe('during the session', () => {
  const planningLink = 'Planning Lucas 8 h – 18 h';

  test.beforeEach(async ({ page, api }) => {
    api.addPlanning(lucasWeek());
    await page.goto('/');
    await expect(page.getByRole('link', { name: planningLink })).toBeVisible();
    api.requests.length = 0;
  });

  test('A2 expired access token: one refresh, the request replayed', async ({ page, api }) => {
    api.accessExpired = true;

    await page.getByRole('link', { name: planningLink }).click();

    await expect(page.getByRole('heading', { name: 'Planning Lucas', level: 1 })).toBeVisible();
    expect(api.calls).toEqual(['GET /plannings/p1', 'POST /auth/refresh', 'GET /plannings/p1']);
  });

  test('A3 refresh token rejected: back to /welcome', async ({ page, api }) => {
    api.user = null;

    await page.getByRole('link', { name: planningLink }).click();

    await expect(page).toHaveURL('/welcome');
    await expect(page.getByRole('alert')).toHaveCount(0);
  });

  test('A4 refresh token replayed: /welcome explains the interruption', async ({ page, api }) => {
    api.accessExpired = true;
    api.fail('POST', '/auth/refresh', 401, { code: 'auth.refresh.token_reused' });

    await page.getByRole('link', { name: planningLink }).click();

    await expect(page).toHaveURL('/welcome');
    await expect(page.getByRole('alert')).toHaveText(
      'Votre session a été interrompue par mesure de sécurité. Reconnectez-vous.',
    );
  });

  const kept = [
    {
      failure: 'throttled',
      status: 429,
      body: { code: 'throttle.too_many_requests', params: { retryAfter: 30 } },
      toast: 'Trop de requêtes. Réessayez dans 30 s.',
    },
    {
      failure: 'server error',
      status: 500,
      body: {},
      toast: 'Une erreur est survenue. Réessayez.',
    },
    {
      failure: 'network failure',
      status: 0,
      body: {},
      toast: 'Connexion impossible. Vérifiez votre réseau et réessayez.',
    },
  ];
  for (const { failure, status, body, toast } of kept) {
    test(`A5 refresh ${failure}: the session is kept`, async ({ page, api }) => {
      api.accessExpired = true;
      api.fail('POST', '/auth/refresh', status, body);

      await page.getByRole('link', { name: planningLink }).click();

      await expect(toasts(page)).toContainText(toast);
      await expect(page).toHaveURL('/');
      await expect(page.getByRole('button', { name: 'Compte : Parent' })).toBeVisible();
    });
  }

  test('A6 permission removed during the session: access denied', async ({ page, api }) => {
    api.fail('GET', '/plannings/p1', 403, { code: 'auth.permission.denied' });

    await page.getByRole('link', { name: planningLink }).click();

    await expect(page).toHaveURL('/access-denied');
    await expect(page.getByRole('heading', { name: 'Accès refusé' })).toBeVisible();
  });
});

test('A6 no realm:planning permission: access denied', async ({ page, api }) => {
  api.user!.permissions = [];

  await page.goto('/');

  await expect(page).toHaveURL('/access-denied');
  await expect(page.getByRole('heading', { name: 'Accès refusé' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Retour à mon espace' })).toHaveAttribute(
    'href',
    `${ADMIN_URL}/dashboard`,
  );
});

test('A7 logout: back to /welcome without checking the session again', async ({ page, api }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Mes plannings' })).toBeVisible();

  await page.getByRole('button', { name: 'Compte : Parent' }).click();
  await page.getByRole('menuitem', { name: 'Se déconnecter' }).click();

  await expect(page).toHaveURL('/welcome');
  expect(api.calls).toEqual(['GET /auth/me', 'GET /plannings', 'POST /auth/logout']);
});

test.describe('API errors on a form', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/new');
    await page.getByRole('textbox', { name: 'Nom *' }).fill('Planning Lucas');
  });

  test('A8 validation.failed: the error under its field', async ({ page, api }) => {
    api.fail('POST', '/plannings', 400, {
      code: 'validation.failed',
      params: { fields: [{ key: 'name', code: 'string.max' }] },
    });

    await page.getByRole('button', { name: 'Enregistrer' }).click();

    const form = page.getByRole('dialog', { name: 'Nouveau planning' });
    await expect(form.getByText('Valeur invalide')).toBeVisible();
    await expect(toasts(page)).toBeEmpty();
  });

  test('A9 throttled: a toast with the delay', async ({ page, api }) => {
    api.fail('POST', '/plannings', 429, {
      code: 'throttle.too_many_requests',
      params: { retryAfter: 30 },
    });

    await page.getByRole('button', { name: 'Enregistrer' }).click();

    await expect(toasts(page)).toContainText('Trop de requêtes. Réessayez dans 30 s.');
    // Announced to screen readers although the dialog hides the rest of the page
    await expect
      .poll(() => page.locator('body').ariaSnapshot())
      .toContain('Trop de requêtes. Réessayez dans 30 s.');
  });
});
