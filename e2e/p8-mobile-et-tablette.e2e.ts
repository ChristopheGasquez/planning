import type { Page } from '@playwright/test';

import type { Planning } from '../src/app/core/models/planning.model';
import { expect, test } from './fixtures';
import { block, dayColumn } from './grid';
import { lucasWeek } from './seeds';

// A week of December 2026: the grid opens on today
const WEDNESDAY = new Date('2026-12-02T10:00:00');
const FRIDAY = new Date('2026-12-04T10:00:00');
const SUNDAY = new Date('2026-12-06T10:00:00');
const WEEK = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi'];

let planning: Planning;

test.beforeEach(({ api }) => {
  planning = api.addPlanning(lucasWeek());
});

async function openOn(page: Page, date: Date): Promise<void> {
  await page.clock.setFixedTime(date);
  await page.goto(`/plannings/${planning.id}`);
}

/** Days in view, with their tab marked as current; a hidden day may stay under the sticky hours. */
async function expectShown(page: Page, shown: string[]): Promise<void> {
  for (const day of WEEK) {
    const tab = page.getByRole('navigation', { name: 'Jours' }).getByRole('button', { name: day });
    if (shown.includes(day)) {
      await expect(dayColumn(page, day)).toBeInViewport({ ratio: 0.9 });
      await expect(tab).toHaveAttribute('aria-current', 'true');
    } else {
      await expect(dayColumn(page, day)).not.toBeInViewport({ ratio: 0.5 });
      await expect(tab).not.toHaveAttribute('aria-current');
    }
  }
}

/** The dialog pane against the bottom of the screen, full width; full height as well if asked. */
async function expectPane(page: Page, selector: string, fullHeight: boolean): Promise<void> {
  const { width, height } = page.viewportSize()!;
  // Polled: the pane slides in from the bottom
  await expect
    .poll(async () => {
      const box = (await page.locator(selector).boundingBox())!;
      return [box.x, box.width, box.y + box.height, fullHeight ? box.y : 0].map(Math.round);
    })
    .toEqual([0, width, height, 0]);
}

test('P8 mobile', { tag: '@mobile' }, async ({ page }) => {
  await test.step('P8.1 opened on a Wednesday: Wednesday shown', async () => {
    await openOn(page, WEDNESDAY);

    await expectShown(page, ['Mercredi']);
  });

  await test.step('P8.2 tab V: Friday shown', async () => {
    await page
      .getByRole('navigation', { name: 'Jours' })
      .getByRole('button', { name: 'Vendredi' })
      .tap();

    await expectShown(page, ['Vendredi']);
  });

  await test.step('P8.3 tap an event: the detail rises from the bottom', async () => {
    await block(page, 'Vendredi', 'Goûter').getByRole('link').tap();

    await expect(page.getByRole('dialog', { name: 'Goûter chez Mamie' })).toBeVisible();
    await expectPane(page, '.dialog-pane--sheet', false);
  });

  await test.step('P8.4 tap Modifier: the form takes the whole screen', async () => {
    await page.getByRole('button', { name: "Actions de l'événement Goûter chez Mamie" }).tap();
    await page.getByRole('menuitem', { name: 'Modifier', exact: true }).tap();

    await expect(page.getByRole('dialog', { name: "Modifier l'événement" })).toBeVisible();
    await expectPane(page, '.dialog-pane--fullscreen', true);
    await page.getByRole('button', { name: 'Annuler' }).tap();
  });

  // P8.5 (long press then drag with a finger): manual, Playwright cannot hold a touch and move

  await test.step('P8.6 filter menu: a panel from the bottom', async () => {
    await page.getByRole('button', { name: 'Filtrer' }).tap();

    await expect(page.getByRole('group', { name: 'Afficher les catégories' })).toBeVisible();
    await expectPane(page, '.cdk-overlay-pane:has(#grid-filters)', false);
    await page.keyboard.press('Escape');
  });

  await test.step('P8.7 print: the whole week, not the day shown', async () => {
    await page.emulateMedia({ media: 'print' });

    // Side by side within the page width; the printed hours are taller than the screen
    const { width } = page.viewportSize()!;
    for (const day of WEEK) {
      const box = (await dayColumn(page, day).boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
    }
    await page.emulateMedia({ media: 'screen' });
  });

  await test.step('P8.8 opened on a Sunday: Monday, the first day, shown', async () => {
    await openOn(page, SUNDAY);

    await expectShown(page, ['Lundi']);
  });
});

test('P8.9 tablette', { tag: '@tablet' }, async ({ page }) => {
  await openOn(page, FRIDAY);

  await expectShown(page, ['Mercredi', 'Jeudi', 'Vendredi']);
});
