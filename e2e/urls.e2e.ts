import type { Planning } from '../src/app/core/models/planning.model';
import { expect, test, toasts } from './fixtures';
import { lucasWeek } from './seeds';

let planning: Planning;

test.beforeEach(({ api }) => {
  planning = api.addPlanning(lucasWeek());
});

const eventId = (title: string) => planning.events.find((event) => event.title === title)!.id;

test('U1 link to a block of a series: the detail of that day over the grid', async ({ page }) => {
  await page.goto(`/plannings/${planning.id}/events/${eventId('École')}?day=3`);

  const detail = page.getByRole('dialog', { name: 'École' });
  await expect(detail).toContainText('Lundi, mardi, mercredi, jeudi, 8 h 30 – 16 h 30');
  // Behind the dialog: hidden from the accessibility tree, found by tag
  await expect(page.locator('h1')).toHaveText('Planning Lucas');
  await detail.getByRole('button', { name: "Actions de l'événement École" }).click();
  await expect(page.getByRole('menuitem', { name: 'Modifier ce jour seulement' })).toHaveAttribute(
    'href',
    /\/edit\?day=3$/,
  );
});

test.describe('a dialog opened from the grid', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(`/plannings/${planning.id}`);
    await page.getByRole('link', { name: /^Judo/ }).click();
    await expect(page.getByRole('dialog', { name: 'Judo' })).toBeVisible();
  });

  test('U2 reload: the same dialog opens again', async ({ page }) => {
    await page.reload();

    await expect(page.getByRole('dialog', { name: 'Judo' })).toBeVisible();
  });

  test('U3 browser back: the dialog closes, the grid stays', async ({ page }) => {
    await page.goBack();

    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page).toHaveURL(`/plannings/${planning.id}`);
    await expect(page.getByRole('heading', { name: 'Planning Lucas', level: 1 })).toBeVisible();
  });
});

test('U4 link with filters: tags shown, other blocks hidden', async ({ page }) => {
  const sport = planning.categories.find((category) => category.name === 'Sport')!;

  await page.goto(`/plannings/${planning.id};categories=${sport.id},none`);

  await expect(
    page.getByRole('list', { name: 'Filtres actifs :' }).getByRole('listitem'),
  ).toHaveText(['Sport', 'Non définie']);
  await expect(page.locator('.grid__title')).toHaveText(['Judo', 'Goûter chez Mamie']);
});

test('U5 unknown planning: an error, back to the list', async ({ page }) => {
  await page.goto('/plannings/unknown');

  await expect(toasts(page)).toContainText("Ce planning n'existe pas ou a été supprimé.");
  await expect(page).toHaveURL('/');
  await expect(page.getByRole('heading', { name: 'Mes plannings' })).toBeVisible();
});
