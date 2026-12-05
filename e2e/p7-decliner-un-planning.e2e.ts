import { expect, test, toasts } from './fixtures';
import { block } from './grid';
import { lucasWeek } from './seeds';

test.beforeEach(async ({ page, api }) => {
  api.addPlanning(lucasWeek());
  await page.goto('/');
});

test('P7 décliner un planning', async ({ page, api }) => {
  const form = page.getByRole('dialog', { name: 'Dupliquer le planning' });
  const [lucas] = api.plannings;
  const planningAction = async (name: string, action: string) => {
    await page.getByRole('button', { name: `Actions pour ${name}` }).click();
    await page.getByRole('menuitem', { name: action }).click();
  };

  await test.step('P7.1 duplicate without the events: a prefilled form', async () => {
    await planningAction('Planning Lucas', 'Dupliquer sans les événements');

    await expect(form.getByRole('textbox', { name: 'Nom *' })).toHaveValue(
      'Copie de Planning Lucas',
    );
    await expect(form.getByLabel('Dernier jour')).toHaveValue(/5$/);
    await expect(form.getByRole('textbox', { name: 'Début' })).toHaveValue('08:00');
    await expect(form.getByRole('textbox', { name: 'Fin' })).toHaveValue('18:00');
    const names = form.getByRole('textbox', { name: 'Nom de la catégorie' });
    await expect(names.nth(0)).toHaveValue('École');
    await expect(names.nth(1)).toHaveValue('Sport');
  });

  await test.step('P7.2 Planning Emma, Sport renamed Danse: Lucas keeps Sport', async () => {
    await form.getByRole('textbox', { name: 'Nom *' }).fill('Planning Emma');
    await form.getByRole('textbox', { name: 'Nom de la catégorie' }).nth(1).fill('Danse');
    await form.getByRole('button', { name: 'Enregistrer' }).click();

    await expect(page.getByRole('link', { name: /^Planning Emma/ })).toBeVisible();
    const emma = api.plannings.find((planning) => planning.name === 'Planning Emma')!;
    expect(emma.categories.map((category) => category.name)).toEqual(['École', 'Danse']);
    expect(emma.events).toEqual([]);
    expect(lucas.categories.map((category) => category.name)).toEqual(['École', 'Sport']);
  });

  await test.step('P7.3 duplicate with the events, edit the copy: the original unchanged', async () => {
    await planningAction('Planning Lucas', 'Dupliquer avec les événements');
    await form.getByRole('button', { name: 'Enregistrer' }).click();
    await page.getByRole('link', { name: /^Copie de Planning Lucas/ }).click();
    await block(page, 'Mercredi', 'Judo').getByRole('link').click();
    await page.getByRole('button', { name: "Actions de l'événement Judo" }).click();
    await page.getByRole('menuitem', { name: 'Modifier', exact: true }).click();
    const eventForm = page.getByRole('dialog', { name: "Modifier l'événement" });
    await eventForm.getByRole('textbox', { name: 'Fin *' }).fill('17:30');
    await eventForm.getByRole('button', { name: 'Enregistrer' }).click();

    await expect(block(page, 'Mercredi', 'Judo')).toContainText('15 h 45 – 17 h 30');
    const judo = lucas.events.find((event) => event.title === 'Judo')!;
    expect(judo.endMinute).toBe(1020);
    await page.getByRole('link', { name: 'Mes plannings' }).click();
  });

  await test.step('P7.4 clear the copy: confirmed, events deleted, structure kept', async () => {
    await planningAction('Copie de Planning Lucas', 'Vider…');
    await page.getByRole('button', { name: 'Vider', exact: true }).click();

    await expect(toasts(page)).toContainText('Planning vidé : 3 événement(s) supprimé(s).');
    const copy = api.plannings.find((planning) => planning.name === 'Copie de Planning Lucas')!;
    expect(copy.events).toEqual([]);
    expect(copy.categories).toHaveLength(2);
  });

  await test.step('P7.5 delete the copy: confirmed, gone from the list', async () => {
    await planningAction('Copie de Planning Lucas', 'Supprimer…');
    await page.getByRole('button', { name: 'Supprimer', exact: true }).click();

    await expect(page.getByRole('link', { name: /^Copie de Planning Lucas/ })).toHaveCount(0);
    await expect(page.getByRole('link', { name: /^Planning Lucas/ })).toBeVisible();
  });
});
