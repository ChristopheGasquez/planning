import { PLANNING_LIMITS } from '../models/planning.constants';

export const SNAP_MINUTES = 15;

// Between a number and its unit: "16 h" never breaks across lines
const NBSP = '\u00a0';

/** Minutes since midnight as a clock time: "8 h 30" in French, "8:30" (24-hour) otherwise. */
export function formatTime(minute: number, lang: string): string {
  const hours = Math.floor(minute / 60);
  const minutes = String(minute % 60).padStart(2, '0');
  if (lang === 'fr') {
    return minute % 60 === 0 ? `${hours}${NBSP}h` : `${hours}${NBSP}h${NBSP}${minutes}`;
  }
  return `${hours}:${minutes}`;
}

/** Start of the 15-minute step containing the minute (8:32 → 8:30). */
export function snapDown(minute: number): number {
  return minute - (minute % SNAP_MINUTES);
}

/** "08:30" → 510; as an end, "00:00" is midnight at the end of the day (1440). */
export function fromTimeInput(value: string, isEnd = false): number {
  const [hours, minutes] = value.split(':').map(Number);
  const minute = hours * 60 + minutes;
  return isEnd && minute === 0 ? PLANNING_LIMITS.minutesPerDay : minute;
}

/** 510 → "08:30"; 1440 → "00:00" (the input has no 24:00). */
export function toTimeInput(minute: number): string {
  const time = minute % PLANNING_LIMITS.minutesPerDay;
  return `${String(Math.floor(time / 60)).padStart(2, '0')}:${String(time % 60).padStart(2, '0')}`;
}

/** Duration as shown in the event form: "1 h 15", "45 min", "2 h"; in English "1 h 15 min". */
export function formatDuration(minutes: number, lang: string): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (!hours) {
    return `${rest}${NBSP}min`;
  }
  if (!rest) {
    return `${hours}${NBSP}h`;
  }
  return lang === 'fr'
    ? `${hours}${NBSP}h${NBSP}${String(rest).padStart(2, '0')}`
    : `${hours}${NBSP}h${NBSP}${rest}${NBSP}min`;
}
