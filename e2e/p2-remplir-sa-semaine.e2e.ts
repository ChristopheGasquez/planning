import type { Planning } from '../src/app/core/models/planning.model';
import { expect, test } from './fixtures';
import { block, clickSlot } from './grid';
import { lucasWeek } from './seeds';

let planning: Planning;

test.beforeEach(async ({ page, api }) => {
  planning = api.addPlanning({ ...lucasWeek(), events: [] });
  await page.goto(`/plannings/${planning.id}`);
});

test('P2 remplir sa semaine', async ({ page, api }) => {
  const form = page.getByRole('dialog', { name: /événement|série/ });
  const category = (name: string) => planning.categories.find((item) => item.name === name)!.id;

  await test.step('P2.1 click Monday around 8:32: Monday, 8:30 – 9:30, 1 h', async () => {
    await clickSlot(page, 'Lundi', 8 * 60 + 32, planning);

    await expect(form.getByRole('button', { name: /^Jours \*/ })).toHaveText('lundi');
    await expect(form.getByRole('textbox', { name: 'Début *' })).toHaveValue('08:30');
    await expect(form.getByRole('textbox', { name: 'Fin *' })).toHaveValue('09:30');
    await expect(form.getByText('Durée : 1 h')).toBeVisible();
  });

  await test.step('P2.2 École until 16:30, category École', async () => {
    await form.getByRole('textbox', { name: 'Titre *' }).fill('École');
    await form.getByRole('textbox', { name: 'Fin *' }).fill('16:30');
    await form.getByRole('button', { name: /^Catégorie/ }).click();
    await page.getByRole('menuitemradio', { name: 'École' }).click();
    await form.getByRole('button', { name: 'Enregistrer' }).click();

    await expect(block(page, 'Lundi', 'École')).toContainText('8 h 30 – 16 h 30');
    // Tint slot 3 (blue), the category's
    await expect(block(page, 'Lundi', 'École')).toHaveAttribute(
      'style',
      /--pla-cat: var\(--pla-color-cat-3\)/,
    );
    expect(api.body('POST', `/plannings/${planning.id}/events`)).toEqual({
      title: 'École',
      days: [1],
      startMinute: 510,
      endMinute: 990,
      categoryId: category('École'),
      location: null,
      description: null,
    });
  });

  await test.step('P2.3 the edit form has Monday checked', async () => {
    await block(page, 'Lundi', 'École').getByRole('link').click();
    await page.getByRole('button', { name: "Actions de l'événement École" }).click();
    await page.getByRole('menuitem', { name: 'Modifier', exact: true }).click();

    await form.getByRole('button', { name: /^Jours \*/ }).click();
    const days = page.getByRole('group', { name: "Jours de l'événement" });
    await expect(days.getByRole('checkbox', { name: 'Lundi' })).toBeChecked();
    await expect(days.getByRole('checkbox', { name: 'Mardi' })).not.toBeChecked();
  });

  await test.step('P2.4 Tuesday to Thursday added: one series on 4 days', async () => {
    const days = page.getByRole('group', { name: "Jours de l'événement" });
    for (const day of ['Mardi', 'Mercredi', 'Jeudi']) {
      await days.getByRole('checkbox', { name: day }).check();
    }
    await days.getByRole('button', { name: 'Fermer' }).click();
    await form.getByRole('button', { name: 'Enregistrer' }).click();

    for (const day of ['Lundi', 'Mardi', 'Mercredi', 'Jeudi']) {
      await expect(block(page, day, 'École')).toBeVisible();
    }
    await expect(block(page, 'Vendredi', 'École')).toHaveCount(0);
    expect(planning.events).toHaveLength(1);
    expect(planning.events[0].days).toEqual([1, 2, 3, 4]);
  });

  await test.step('P2.5 an end before the start: not saved, an error', async () => {
    await clickSlot(page, 'Mercredi', 17 * 60 + 10, planning);
    await form.getByRole('textbox', { name: 'Titre *' }).fill('Judo');
    await form.getByRole('textbox', { name: 'Début *' }).fill('09:00');
    await form.getByRole('textbox', { name: 'Fin *' }).fill('08:00');
    await form.getByRole('button', { name: 'Enregistrer' }).click();

    await expect(form.getByText('La fin doit être après le début.')).toBeVisible();
    expect(planning.events).toHaveLength(1);
  });

  await test.step('P2.6 Judo over École on Wednesday: side by side', async () => {
    await form.getByRole('textbox', { name: 'Début *' }).fill('15:45');
    await form.getByRole('textbox', { name: 'Fin *' }).fill('17:00');
    await form.getByRole('button', { name: /^Catégorie/ }).click();
    await page.getByRole('menuitemradio', { name: 'Sport' }).click();
    await form.getByRole('button', { name: 'Enregistrer' }).click();

    const judo = (await block(page, 'Mercredi', 'Judo').boundingBox())!;
    const ecole = (await block(page, 'Mercredi', 'École').boundingBox())!;
    expect(judo.x >= ecole.x + ecole.width || ecole.x >= judo.x + judo.width).toBe(true);
  });

  await test.step('P2.7 Goûter chez Mamie without category: gray, Non définie', async () => {
    await clickSlot(page, 'Vendredi', 16 * 60, planning);
    await form.getByRole('textbox', { name: 'Titre *' }).fill('Goûter chez Mamie');
    await form.getByRole('button', { name: 'Enregistrer' }).click();

    const gouter = block(page, 'Vendredi', 'Goûter chez Mamie');
    await expect(gouter).toHaveClass(/\bnd\b/);
    await gouter.getByRole('link').click();
    await expect(page.getByRole('dialog', { name: 'Goûter chez Mamie' })).toContainText(
      'Non définie',
    );
    await page.getByRole('button', { name: 'Fermer' }).click();
  });

  await test.step('P2.8 click Thursday at 17:40: 17:30 – 18:00', async () => {
    await clickSlot(page, 'Jeudi', 17 * 60 + 40, planning);

    await expect(form.getByRole('textbox', { name: 'Début *' })).toHaveValue('17:30');
    await expect(form.getByRole('textbox', { name: 'Fin *' })).toHaveValue('18:00');
  });
});
