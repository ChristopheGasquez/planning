import type { Planning } from '../src/app/core/models/planning.model';
import { expect, test } from './fixtures';
import { block, dragBlock } from './grid';
import { lucasWeek } from './seeds';

let planning: Planning;

test.beforeEach(async ({ page, api }) => {
  planning = api.addPlanning(lucasWeek());
  await page.goto(`/plannings/${planning.id}`);
});

test('P3 ajuster un événement', async ({ page, api }) => {
  const gouter = planning.events.find((event) => event.title === 'Goûter chez Mamie')!;
  const patched = () => api.body('PATCH', `/plannings/${planning.id}/events/${gouter.id}`);

  await test.step('P3.1 one step down: 16:22 – 17:22, minutes kept', async () => {
    await dragBlock(page, block(page, 'Vendredi', 'Goûter'), { steps: 1 }, planning);

    await expect(block(page, 'Vendredi', 'Goûter')).toContainText('16 h 22 – 17 h 22');
    await expect.poll(patched).toEqual({ days: [5], startMinute: 982, endMinute: 1042 });
  });

  await test.step('P3.2 to Thursday: title, category, location, description kept', async () => {
    await dragBlock(page, block(page, 'Vendredi', 'Goûter'), { days: -1 }, planning);

    const moved = block(page, 'Jeudi', 'Goûter chez Mamie');
    await expect(moved).toContainText('16 h 22 – 17 h 22');
    await expect(moved).toContainText('Chez Mamie');
    await expect(moved).toContainText('Apporter le gâteau');
    await expect(moved).toContainText('Non définie');
    await expect(block(page, 'Vendredi', 'Goûter')).toHaveCount(0);
    await expect.poll(patched).toEqual({ days: [4], startMinute: 982, endMinute: 1042 });
  });

  await test.step('P3.3 down to the end of the range: 17:37 – 18:00 (23 min)', async () => {
    await dragBlock(page, block(page, 'Jeudi', 'Goûter'), { steps: 5 }, planning);

    await expect(block(page, 'Jeudi', 'Goûter')).toContainText('17 h 37 – 18 h');
    await expect.poll(patched).toEqual({ days: [4], startMinute: 1057, endMinute: 1080 });
  });

  await test.step('P3.4 two steps up: 17:07 – 17:30, the shorter duration kept', async () => {
    await dragBlock(page, block(page, 'Jeudi', 'Goûter'), { steps: -2 }, planning);

    await expect(block(page, 'Jeudi', 'Goûter')).toContainText('17 h 07 – 17 h 30');
    await expect.poll(patched).toEqual({ days: [4], startMinute: 1027, endMinute: 1050 });
  });

  const form = page.getByRole('dialog', { name: "Modifier l'événement" });

  await test.step('P3.5 end typed at 17:58: saved to the minute', async () => {
    await block(page, 'Jeudi', 'Goûter').getByRole('link').click();
    await page.getByRole('button', { name: "Actions de l'événement Goûter chez Mamie" }).click();
    await page.getByRole('menuitem', { name: 'Modifier', exact: true }).click();
    await form.getByRole('textbox', { name: 'Fin *' }).fill('17:58');
    await expect(form.getByText('Durée : 51 min')).toBeVisible();
    await form.getByRole('button', { name: 'Enregistrer' }).click();

    await expect(block(page, 'Jeudi', 'Goûter')).toContainText('17 h 07 – 17 h 58');
    expect(patched()).toMatchObject({ startMinute: 1027, endMinute: 1078 });
  });

  await test.step('P3.6 end typed at 18:30: out of the range, not saved', async () => {
    await block(page, 'Jeudi', 'Goûter').getByRole('link').click();
    await page.getByRole('button', { name: "Actions de l'événement Goûter chez Mamie" }).click();
    await page.getByRole('menuitem', { name: 'Modifier', exact: true }).click();
    await form.getByRole('textbox', { name: 'Fin *' }).fill('18:30');
    await form.getByRole('button', { name: 'Enregistrer' }).click();

    await expect(form.getByText("L'événement doit rester entre 8 h et 18 h.")).toBeVisible();
    expect(gouter.endMinute).toBe(1078);
  });
});
