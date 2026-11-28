import { PLANNING_LIMITS } from '../models/planning.constants';

const WEEK = PLANNING_LIMITS.dayMax;

/** ISO days of a planning in display order; the sequence may wrap past Sunday (5, 4 → Fri, Sat, Sun, Mon). */
export function planningDays(firstDay: number, dayCount: number): number[] {
  return Array.from({ length: dayCount }, (_, index) => ((firstDay - 1 + index) % WEEK) + 1);
}
