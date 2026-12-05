import { expect, test } from './fixtures';

const WEEK = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi'];

test('P1 premier planning', async ({ page, api }) => {
  await page.goto('/');

  await test.step('P1.1 the empty list offers to create a planning', async () => {
    await expect(page.getByText("Vous n'avez pas encore de planning")).toBeVisible();
  });

  await test.step('P1.2 create Planning Lucas, Monday to Friday, 8 to 18', async () => {
    await page.getByRole('link', { name: 'Créer mon premier planning' }).click();
    const form = page.getByRole('dialog', { name: 'Nouveau planning' });
    await form.getByRole('textbox', { name: 'Nom *' }).fill('Planning Lucas');
    await form.getByLabel('Premier jour').selectOption({ label: 'Lundi' });
    await form.getByLabel('Dernier jour').selectOption({ label: 'Vendredi' });
    await form.getByLabel('Début').fill('08:00');
    await form.getByLabel('Fin', { exact: true }).fill('18:00');
    await form.getByRole('button', { name: 'Enregistrer' }).click();
    // A created planning opens at once
    await expect(page).toHaveURL(/\/plannings\/p\d+$/);

    expect(api.body('POST', '/plannings')).toEqual({
      name: 'Planning Lucas',
      firstDay: 1,
      dayCount: 5,
      startMinute: 480,
      endMinute: 1080,
      // Default categories: the first five tints, named after them
      categories: [
        { name: 'Vert', color: 1 },
        { name: 'Orange', color: 2 },
        { name: 'Bleu', color: 3 },
        { name: 'Violet', color: 4 },
        { name: 'Jaune', color: 5 },
      ],
    });
    await page.getByRole('link', { name: 'Mes plannings' }).click();
    await expect(page.getByRole('link', { name: 'Planning Lucas 8 h – 18 h' })).toBeVisible();
  });

  await test.step('P1.3 the grid shows Monday to Friday, 8 to 18, no event', async () => {
    await page.getByRole('link', { name: 'Planning Lucas' }).click();

    await expect(page.getByRole('heading', { name: 'Planning Lucas', level: 1 })).toBeVisible();
    for (const day of WEEK) {
      await expect(page.getByRole('list', { name: day })).toBeVisible();
    }
    await expect(page.getByRole('list', { name: 'Samedi' })).toHaveCount(0);
    // Hour labels are hidden from screen readers
    const hours = page.locator('.grid__hours span');
    await expect(hours.first()).toHaveText('8 h');
    await expect(hours.last()).toHaveText('18 h');
    await expect(page.locator('.grid__event')).toHaveCount(0);
  });

  await test.step('P1.4 rename Bleu and Vert, add Musique', async () => {
    await page.getByRole('button', { name: 'Actions du planning Planning Lucas' }).click();
    await page.getByRole('menuitem', { name: 'Modifier le planning' }).click();
    const form = page.getByRole('dialog', { name: 'Modifier le planning' });
    const names = form.getByRole('textbox', { name: 'Nom de la catégorie' });
    // Default order: Vert, Orange, Bleu, Violet, Jaune
    await names.nth(2).fill('École');
    await names.nth(0).fill('Sport');
    await form.getByRole('button', { name: 'Ajouter une catégorie' }).click();
    // The new row is named after its tint: wait for it before renaming
    await expect(names).toHaveCount(6);
    await names.nth(5).fill('Musique');
    await form.getByRole('button', { name: 'Enregistrer' }).click();
    await expect(form).toHaveCount(0);

    await page.getByRole('button', { name: 'Filtrer' }).click();
    await expect(
      page.getByRole('group', { name: 'Afficher les catégories' }).locator('label'),
    ).toHaveText(['Sport', 'Orange', 'École', 'Violet', 'Jaune', 'Musique', 'Non définie']);
  });
});
