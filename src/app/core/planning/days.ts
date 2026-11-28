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
