import { PlanningEvent } from '../models/planning.model';

export interface PlacedEvent {
  event: PlanningEvent;
  column: number;
  columns: number;
}

/** Side by side layout of one day (spec 3.5): overlapping events share the width. */
export function layoutDay(events: PlanningEvent[]): PlacedEvent[] {
  const sorted = [...events].sort(
    (a, b) => a.startMinute - b.startMinute || b.endMinute - a.endMinute,
  );
  const placed: PlacedEvent[] = [];
  let group: PlacedEvent[] = [];
  let columnEnds: number[] = [];
  let groupEnd = -1;
  const closeGroup = () => group.forEach((item) => (item.columns = columnEnds.length));
  for (const event of sorted) {
    // Once every event of the group has ended, the next one starts a new group
    if (event.startMinute >= groupEnd) {
      closeGroup();
      group = [];
      columnEnds = [];
    }
    let column = columnEnds.findIndex((end) => end <= event.startMinute);
    if (column === -1) {
      column = columnEnds.length;
    }
    columnEnds[column] = event.endMinute;
    const item = { event, column, columns: 0 };
    group.push(item);
    placed.push(item);
    groupEnd = Math.max(groupEnd, event.endMinute);
  }
  closeGroup();
  return placed;
}
