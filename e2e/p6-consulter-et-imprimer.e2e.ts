import type { Planning } from '../src/app/core/models/planning.model';
import { expect, test } from './fixtures';
import { lucasWeek } from './seeds';

let planning: Planning;

test.beforeEach(async ({ page, api }) => {
  planning = api.addPlanning(lucasWeek());
  await page.goto(`/plannings/${planning.id}`);
});

test('P6 consulter et imprimer', async ({ page }) => {
  const titles = page.locator('.grid__title');
  const tags = page.getByRole('list', { name: 'Filtres actifs :' }).getByRole('listitem');
  const filters = page.getByRole('group', { name: 'Afficher les catégories' });

  await test.step('P6.1 École and Sport: only their events, two tags', async () => {
    await page.getByRole('button', { name: 'Filtrer' }).click();
    await filters.getByRole('checkbox', { name: 'École' }).check();
    await filters.getByRole('checkbox', { name: 'Sport' }).check();

    await expect(tags).toHaveText(['École', 'Sport']);
    await expect(titles).toHaveText(['École', 'École', 'École', 'Judo', 'École']);
    await expect(page).toHaveURL(/;categories=/);
  });

  await test.step('P6.2 Non définie as well: the gray events again, a third tag', async () => {
    await filters.getByRole('checkbox', { name: 'Non définie' }).check();

    await expect(tags).toHaveText(['École', 'Sport', 'Non définie']);
    await expect(titles.filter({ hasText: 'Goûter chez Mamie' })).toBeVisible();
  });

  await test.step('P6.3 cross of the Non définie tag: the gray events hidden', async () => {
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Retirer le filtre Non définie' }).click();

    await expect(tags).toHaveText(['École', 'Sport']);
    await expect(titles.filter({ hasText: 'Goûter chez Mamie' })).toHaveCount(0);
  });

  await test.step('P6.4 print: the filtered week, its name, filters and legend', async () => {
    await page.evaluate(() => {
      (window as unknown as { printed: number }).printed = 0;
      window.print = () => (window as unknown as { printed: number }).printed++;
    });
    await page.getByRole('button', { name: 'Actions du planning Planning Lucas' }).click();
    await page.getByRole('menuitem', { name: 'Imprimer' }).click();
    expect(await page.evaluate(() => (window as unknown as { printed: number }).printed)).toBe(1);

    await page.emulateMedia({ media: 'print' });
    await expect(page.getByRole('heading', { name: 'Planning Lucas', level: 1 })).toBeVisible();
    await expect(tags).toHaveText(['École', 'Sport']);
    await expect(page.getByRole('list', { name: 'Légende' })).toBeVisible();
    await expect(page.getByRole('list', { name: 'Légende' }).getByRole('listitem')).toHaveText([
      'École',
      'Sport',
    ]);
    await page.emulateMedia({ media: 'screen' });
  });

  await test.step('P6.5 closed and opened again: no filter, everything shown', async () => {
    await page.getByRole('link', { name: 'Mes plannings' }).click();
    await page.getByRole('link', { name: /^Planning Lucas/ }).click();

    await expect(tags).toHaveCount(0);
    await expect(titles.filter({ hasText: 'Goûter chez Mamie' })).toBeVisible();
  });
});
