import type { Planning } from '../src/app/core/models/planning.model';
import { expect, test } from './fixtures';
import { block, dayColumn } from './grid';
import { lucasWeek } from './seeds';

let planning: Planning;

test.beforeEach(async ({ page, api }) => {
  const week = lucasWeek();
  const events = week.events!.map((event) =>
    // Goûter on Thursday, 16:37 – 17:30 (end of journey 3)
    event.title === 'Goûter chez Mamie'
      ? { ...event, days: [4], startMinute: 997, endMinute: 1050 }
      : event,
  );
  events.push({
    title: 'Piscine',
    days: [5],
    startMinute: 600,
    endMinute: 660,
    categoryIndex: 1,
    location: null,
    description: null,
  });
  planning = api.addPlanning({ ...week, events });
  await page.goto(`/plannings/${planning.id}`);
});

test('P4 réorganiser la structure', async ({ page }) => {
  const form = page.getByRole('dialog', { name: 'Modifier le planning' });
  const alert = page.getByRole('alertdialog', { name: 'Confirmer les modifications' });
  const hours = page.locator('.grid__hours span');
  const editPlanning = async () => {
    await page.getByRole('button', { name: 'Actions du planning Planning Lucas' }).click();
    await page.getByRole('menuitem', { name: 'Modifier le planning' }).click();
  };

  await test.step('P4.1 Monday to Thursday: the alert lists the Friday event', async () => {
    await editPlanning();
    await form.getByLabel('Dernier jour').selectOption({ label: 'Jeudi' });
    await form.getByRole('button', { name: 'Enregistrer' }).click();

    await expect(alert).toContainText('Jours retirés : Vendredi');
    await expect(alert).toContainText('Piscine (Vendredi, 10 h – 11 h), supprimé');
  });

  await test.step('P4.2 cancel: nothing changes', async () => {
    await alert.getByRole('button', { name: 'Annuler' }).click();
    await form.getByRole('button', { name: 'Annuler' }).click();

    await expect(dayColumn(page, 'Vendredi')).toBeVisible();
    expect(planning.dayCount).toBe(5);
  });

  await test.step('P4.3 again and confirm: Friday and its event are gone', async () => {
    await editPlanning();
    await form.getByLabel('Dernier jour').selectOption({ label: 'Jeudi' });
    await form.getByRole('button', { name: 'Enregistrer' }).click();
    await alert.getByRole('button', { name: 'Valider' }).click();

    await expect(dayColumn(page, 'Vendredi')).toHaveCount(0);
    expect(planning.events.map((event) => event.title)).not.toContain('Piscine');
  });

  await test.step('P4.4 range 8 – 17: Goûter will be shortened', async () => {
    await editPlanning();
    await form.getByRole('textbox', { name: 'Fin' }).fill('17:00');
    await form.getByRole('button', { name: 'Enregistrer' }).click();

    await expect(alert).toContainText('Plage réduite : 8 h – 17 h');
    await expect(alert).toContainText(
      'Goûter chez Mamie (Jeudi, 16 h 37 – 17 h 30), raccourci à 16 h 37 – 17 h',
    );
  });

  await test.step('P4.5 confirm: Goûter 16:37 – 17:00, the grid ends at 17:00', async () => {
    await alert.getByRole('button', { name: 'Valider' }).click();

    await expect(block(page, 'Jeudi', 'Goûter')).toContainText('16 h 37 – 17 h');
    await expect(hours.last()).toHaveText('17 h');
  });

  await test.step('P4.6 range 7 – 19: no alert, a taller grid', async () => {
    await editPlanning();
    await form.getByRole('textbox', { name: 'Début' }).fill('07:00');
    await form.getByRole('textbox', { name: 'Fin' }).fill('19:00');
    await form.getByRole('button', { name: 'Enregistrer' }).click();

    await expect(form).toHaveCount(0);
    await expect(alert).toHaveCount(0);
    await expect(hours.first()).toHaveText('7 h');
    await expect(hours.last()).toHaveText('19 h');
  });
});
