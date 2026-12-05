import type { Planning } from '../src/app/core/models/planning.model';
import { expect, test, toasts } from './fixtures';
import { block, dragBlock } from './grid';
import { lucasWeek } from './seeds';

let planning: Planning;

test.beforeEach(async ({ page, api }) => {
  planning = api.addPlanning(lucasWeek());
  await page.goto(`/plannings/${planning.id}`);
});

test('P9 gérer une série', async ({ page, api }) => {
  const series = planning.events.find((event) => event.title === 'École')!;
  const actions = page.getByRole('button', { name: "Actions de l'événement École" });

  await test.step('P9.1 Wednesday block: the series days, both edit choices', async () => {
    await block(page, 'Mercredi', 'École').getByRole('link').click();

    await expect(page.getByRole('dialog', { name: 'École' })).toContainText(
      'Lundi, mardi, mercredi, jeudi, 8 h 30 – 16 h 30',
    );
    await expect(page).toHaveURL(/\?day=3$/);
    await actions.click();
    await expect(page.getByRole('menuitem', { name: 'Modifier la série' })).toBeVisible();
    await expect(page.getByRole('menuitem', { name: 'Modifier ce jour seulement' })).toBeVisible();
  });

  await test.step('P9.2 this day only, ending at 12:00: Wednesday detached', async () => {
    await page.getByRole('menuitem', { name: 'Modifier ce jour seulement' }).click();
    const form = page.getByRole('dialog', { name: 'Modifier ce jour seulement' });
    await form.getByRole('textbox', { name: 'Fin *' }).fill('12:00');
    await form.getByRole('button', { name: 'Enregistrer' }).click();

    await expect(block(page, 'Mercredi', 'École')).toContainText('8 h 30 – 12 h');
    expect(api.body('POST', `/plannings/${planning.id}/events/${series.id}/detach`)).toMatchObject({
      day: 3,
      event: { days: [3], startMinute: 510, endMinute: 720 },
    });
    expect(series.days).toEqual([1, 2, 4]);
  });

  await test.step('P9.3 Thursday dragged an hour down: detached, a toast', async () => {
    await dragBlock(page, block(page, 'Jeudi', 'École'), { steps: 4 }, planning);

    await expect(toasts(page)).toContainText('École du jeudi déplacé et détaché de la série.');
    await expect(block(page, 'Jeudi', 'École')).toContainText('9 h 30 – 17 h 30');
    for (const day of ['Lundi', 'Mardi']) {
      await expect(block(page, day, 'École')).toContainText('8 h 30 – 16 h 30');
    }
    expect(series.days).toEqual([1, 2]);
  });

  await test.step('P9.4 edit the series with no day: not saved, an error', async () => {
    await block(page, 'Lundi', 'École').getByRole('link').click();
    await actions.click();
    await page.getByRole('menuitem', { name: 'Modifier la série' }).click();
    const form = page.getByRole('dialog', { name: 'Modifier la série' });
    await form.getByRole('button', { name: /^Jours \*/ }).click();
    const days = page.getByRole('group', { name: "Jours de l'événement" });
    for (const day of ['Lundi', 'Mardi']) {
      await days.getByRole('checkbox', { name: day }).uncheck();
    }
    await days.getByRole('button', { name: 'Fermer' }).click();
    await form.getByRole('button', { name: 'Enregistrer' }).click();

    await expect(form.getByText('Choisissez au moins un jour.')).toBeVisible();
    expect(series.days).toEqual([1, 2]);
    await form.getByRole('button', { name: 'Annuler' }).click();
  });

  await test.step('P9.5 delete Tuesday: Monday is left in the series', async () => {
    await block(page, 'Mardi', 'École').getByRole('link').click();
    await actions.click();
    await page.getByRole('menuitem', { name: 'Supprimer ce jour…' }).click();
    await page.getByRole('button', { name: 'Supprimer ce jour' }).click();

    await expect(block(page, 'Mardi', 'École')).toHaveCount(0);
    expect(series.days).toEqual([1]);
  });
});
