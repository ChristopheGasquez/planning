import { PlanningEvent } from '../models/planning.model';

export interface PlacedEvent {
  event: PlanningEvent;
  column: number;
  columns: number;
}

/**
 * Side by side layout of one day (spec 3.5): overlapping events share the width. A block too
 * short to show a title line is drawn `minDuration` long, moved up to stay before `endMinute`:
 * it overlaps the events of its drawn range.
 */
export function layoutDay(
  events: PlanningEvent[],
  minDuration = 0,
  endMinute = Infinity,
): PlacedEvent[] {
  const drawn = events.map((event) => {
    const start = Math.min(event.startMinute, endMinute - minDuration);
    return { event, start, end: Math.max(event.endMinute, start + minDuration) };
  });
  const sorted = drawn.sort((a, b) => a.start - b.start || b.end - a.end);
  const placed: PlacedEvent[] = [];
  let group: PlacedEvent[] = [];
  let columnEnds: number[] = [];
  let groupEnd = -1;
  const closeGroup = () => group.forEach((item) => (item.columns = columnEnds.length));
  for (const { event, start, end } of sorted) {
    // Once every event of the group has ended, the next one starts a new group
    if (start >= groupEnd) {
      closeGroup();
      group = [];
      columnEnds = [];
    }
    let column = columnEnds.findIndex((columnEnd) => columnEnd <= start);
    if (column === -1) {
      column = columnEnds.length;
    }
    columnEnds[column] = end;
    const item = { event, column, columns: 0 };
    group.push(item);
    placed.push(item);
    groupEnd = Math.max(groupEnd, end);
  }
  closeGroup();
  return placed;
}
