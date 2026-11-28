export const SNAP_MINUTES = 15;

/** Minutes since midnight as a clock time: "8 h 30" in French, "8:30" (24-hour) otherwise. */
export function formatTime(minute: number, lang: string): string {
  const hours = Math.floor(minute / 60);
  const minutes = String(minute % 60).padStart(2, '0');
  if (lang === 'fr') {
    return minute % 60 === 0 ? `${hours} h` : `${hours} h ${minutes}`;
  }
  return `${hours}:${minutes}`;
}

/** Start of the 15-minute step containing the minute (8:32 → 8:30). */
export function snapDown(minute: number): number {
  return minute - (minute % SNAP_MINUTES);
}
