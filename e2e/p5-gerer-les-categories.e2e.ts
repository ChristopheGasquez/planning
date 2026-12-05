import type { Planning } from '../src/app/core/models/planning.model';
import { expect, test } from './fixtures';
import { block } from './grid';
import { lucasWeek } from './seeds';

let planning: Planning;

test.beforeEach(async ({ page, api }) => {
  const week = lucasWeek();
  planning = api.addPlanning({
    ...week,
    categories: [...week.categories, { name: 'Musique', color: 6 }],
    events: [
      ...week.events!,
      {
        title: 'Piano',
        days: [2],
        startMinute: 1020,
        endMinute: 1080,
        categoryIndex: 2,
        location: null,
        description: null,
      },
    ],
  });
  await page.goto(`/plannings/${planning.id}`);
});

const tint = (slot: number) => new RegExp(`--pla-cat: var\\(--pla-color-cat-${slot}\\)`);

test('P5 gérer les catégories', async ({ page }) => {
  const form = page.getByRole('dialog', { name: 'Modifier le planning' });
  const editPlanning = async () => {
    await page.getByRole('button', { name: 'Actions du planning Planning Lucas' }).click();
    await page.getByRole('menuitem', { name: 'Modifier le planning' }).click();
  };

  await test.step('P5.1 Sport from green to yellow: its events turn yellow', async () => {
    await expect(block(page, 'Mercredi', 'Judo')).toHaveAttribute('style', tint(1));
    await editPlanning();
    await form.getByRole('button', { name: 'Couleur de Sport' }).click();
    await page.getByRole('menuitemradio', { name: 'Jaune' }).click();
    await form.getByRole('button', { name: 'Enregistrer' }).click();

    await expect(block(page, 'Mercredi', 'Judo')).toHaveAttribute('style', tint(5));
  });

  await test.step('P5.2 Musique deleted: its events stay, gray, Non définie', async () => {
    await editPlanning();
    await form.getByRole('button', { name: 'Supprimer la catégorie Musique' }).click();
    await form.getByRole('button', { name: 'Enregistrer' }).click();
    const alert = page.getByRole('alertdialog', { name: 'Confirmer les modifications' });
    await expect(alert).toContainText('Supprimer la catégorie Musique ?');
    await alert.getByRole('button', { name: 'Valider' }).click();

    const piano = block(page, 'Mardi', 'Piano');
    await expect(piano).toContainText('17 h – 18 h');
    await expect(piano).toHaveClass(/\bnd\b/);
    await expect(piano).toContainText('Non définie');
  });

  await test.step('P5.3 Sport given to one of them: yellow', async () => {
    await block(page, 'Mardi', 'Piano').getByRole('link').click();
    await page.getByRole('button', { name: "Actions de l'événement Piano" }).click();
    await page.getByRole('menuitem', { name: 'Modifier', exact: true }).click();
    const eventForm = page.getByRole('dialog', { name: "Modifier l'événement" });
    await eventForm.getByRole('button', { name: /^Catégorie/ }).click();
    await page.getByRole('menuitemradio', { name: 'Sport' }).click();
    await eventForm.getByRole('button', { name: 'Enregistrer' }).click();

    await expect(block(page, 'Mardi', 'Piano')).toHaveAttribute('style', tint(5));
  });

  await test.step('P5.4 Non définie cannot be renamed or deleted', async () => {
    await editPlanning();

    const names = form.getByRole('textbox', { name: 'Nom de la catégorie' });
    await expect(names).toHaveCount(2);
    await expect(names.nth(0)).toHaveValue('École');
    await expect(names.nth(1)).toHaveValue('Sport');
    await expect(
      form.getByRole('button', { name: 'Supprimer la catégorie Non définie' }),
    ).toHaveCount(0);
  });
});
