import type { Locator, Page } from '@playwright/test';

import type { TimeRange } from '../src/app/core/models/planning.model';

const SNAP_MINUTES = 15;

export function dayColumn(page: Page, day: string): Locator {
  return page.getByRole('list', { name: day, exact: true });
}

export function block(page: Page, day: string, title: string): Locator {
  return dayColumn(page, day).getByRole('listitem').filter({ hasText: title });
}

/** Clicks the empty part of a day at a minute of the planning range (spec 6.1). */
export async function clickSlot(page: Page, day: string, minute: number, range: TimeRange) {
  const column = dayColumn(page, day);
  const { height } = (await column.boundingBox())!;
  const y = ((minute - range.startMinute) / (range.endMinute - range.startMinute)) * height;
  await column.click({ position: { x: 4, y } });
}

/** Drags a block with the mouse by whole days and 15-minute steps (spec 6.3). */
export async function dragBlock(
  page: Page,
  target: Locator,
  move: { days?: number; steps?: number },
  range: TimeRange,
) {
  const box = (await target.boundingBox())!;
  const column = (await target.locator('xpath=ancestor::ul[1]').boundingBox())!;
  const stepHeight = (column.height / (range.endMinute - range.startMinute)) * SNAP_MINUTES;
  // Near the top: a short block stays under the pointer
  const x = box.x + box.width / 2;
  const y = box.y + Math.min(box.height / 2, 8);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + (move.days ?? 0) * column.width, y + (move.steps ?? 0) * stepHeight, {
    steps: 10,
  });
  await page.mouse.up();
}
