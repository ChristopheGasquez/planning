import { TimeRange } from '../models/planning.model';
import { SNAP_MINUTES, snapDown } from './time';

const DEFAULT_DURATION = 60;

/** Slot proposed by a click on an empty cell (spec 6.1): snapped start, one hour, cut at the range end. */
export function slotAt(minute: number, range: TimeRange): TimeRange {
  const startMinute = Math.max(snapDown(minute), range.startMinute);
  return { startMinute, endMinute: Math.min(startMinute + DEFAULT_DURATION, range.endMinute) };
}

/**
 * Times after a drag of `steps` 15-minute steps (spec 6.3): exact minutes are kept; the event stops at
 * the range start; at the range end its duration is cut for good, down to 15 minutes at most.
 */
export function moveBy(event: TimeRange, steps: number, range: TimeRange): TimeRange {
  const duration = event.endMinute - event.startMinute;
  let startMinute = event.startMinute + steps * SNAP_MINUTES;
  while (startMinute < range.startMinute) {
    startMinute += SNAP_MINUTES;
  }
  // Cut at the range end, never under 15 minutes (or its own duration when shorter)
  while (startMinute > range.endMinute - Math.min(duration, SNAP_MINUTES)) {
    startMinute -= SNAP_MINUTES;
  }
  return { startMinute, endMinute: Math.min(startMinute + duration, range.endMinute) };
}

export interface Point {
  x: number;
  y: number;
}

/** A block: an event on one of its days. */
export type EventPlace = TimeRange & { day: number };

/** Where a block dragged by `offset` px lands (spec 6.3): nearest day column, 15-minute steps. */
export function dragTo(
  event: EventPlace,
  days: number[],
  range: TimeRange,
  offset: Point,
  grid: { columnWidth: number; minuteHeight: number },
): EventPlace {
  const from = days.indexOf(event.day);
  const to = Math.min(Math.max(from + Math.round(offset.x / grid.columnWidth), 0), days.length - 1);
  const steps = Math.round(offset.y / (grid.minuteHeight * SNAP_MINUTES));
  return { day: days[to], ...moveBy(event, steps, range) };
}

export type EventError = 'titleRequired' | 'endNotAfterStart' | 'outOfRange' | 'outsideDays';

/** Invalid event reasons (spec 5.3); midnight is covered by the range, which never ends after 24 h. */
export function eventErrors(
  event: TimeRange & { days: number[]; title: string },
  planning: TimeRange & { days: number[] },
): EventError[] {
  const errors: EventError[] = [];
  if (!event.title.trim()) {
    errors.push('titleRequired');
  }
  if (event.endMinute <= event.startMinute) {
    errors.push('endNotAfterStart');
  }
  if (event.startMinute < planning.startMinute || event.endMinute > planning.endMinute) {
    errors.push('outOfRange');
  }
  if (event.days.some((day) => !planning.days.includes(day))) {
    errors.push('outsideDays');
  }
  return errors;
}

export interface Area {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/** Edge zones of a scroll area: a share of its size, at least the minimum. */
const EDGE_SHARE = 0.15;
const EDGE_MIN = 32;

/**
 * Where to scroll while a block is dragged to an edge of the visible area: -1 (left, up), 1 (right,
 * down) or 0 on each axis. Only toward the edge the pointer moved to since `from` (the pickup
 * point), so that a block picked up near an edge does not scroll by itself.
 */
export function edgeScroll(point: Point, from: Point, area: Area): Point {
  const along = (value: number, start: number, end: number, origin: number) => {
    const zone = Math.max(EDGE_MIN, (end - start) * EDGE_SHARE);
    if (value < start + zone && value < origin) {
      return -1;
    }
    return value > end - zone && value > origin ? 1 : 0;
  };
  return {
    x: along(point.x, area.left, area.right, from.x),
    y: along(point.y, area.top, area.bottom, from.y),
  };
}
