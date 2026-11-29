import { PLANNING_LIMITS } from '../models/planning.constants';

const WEEK = PLANNING_LIMITS.dayMax;

/** ISO days of a planning in display order; the sequence may wrap past Sunday (5, 4 → Fri, Sat, Sun, Mon). */
export function planningDays(firstDay: number, dayCount: number): number[] {
  return Array.from({ length: dayCount }, (_, index) => ((firstDay - 1 + index) % WEEK) + 1);
}

/** Last ISO day of a sequence (5, 4 → 1). */
export function lastDay(firstDay: number, dayCount: number): number {
  return ((firstDay - 2 + dayCount) % WEEK) + 1;
}

/** Days from the first to the last one included; a last day before the first wraps past Sunday. */
export function dayCountBetween(firstDay: number, lastDay: number): number {
  return ((lastDay - firstDay + WEEK) % WEEK) + 1;
}

/**
 * Index of the first day shown when only `visible` days fit (spec 7.3): today if it is in the
 * planning, else the first day; with several days, today is centered without going past the ends.
 */
export function firstShownIndex(days: number[], today: number, visible: number): number {
  const index = days.indexOf(today);
  if (index < 0) {
    return 0;
  }
  const start = index - Math.floor((visible - 1) / 2);
  return Math.max(0, Math.min(start, days.length - visible));
}
