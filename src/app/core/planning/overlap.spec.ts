import { PlanningEvent } from '../models/planning.model';
import { layoutDay } from './overlap';

const h = (hours: number, minutes = 0) => hours * 60 + minutes;

function event(id: string, start: number, end: number): PlanningEvent {
  return {
    id,
    days: [1],
    startMinute: start,
    endMinute: end,
    title: id,
    categoryId: null,
    location: null,
    description: null,
    createdAt: '',
    updatedAt: '',
  };
}

// id → [column, columns]
const layout = (events: PlanningEvent[], minDuration?: number, endMinute?: number) =>
  Object.fromEntries(
    layoutDay(events, minDuration, endMinute).map(({ event, column, columns }) => [
      event.id,
      [column, columns],
    ]),
  );

describe('layoutDay', () => {
  it('gives a lone event the whole width', () => {
    expect(layout([event('a', h(9), h(10))])).toEqual({ a: [0, 1] });
  });

  it('puts overlapping events side by side', () => {
    expect(layout([event('b', h(9, 30), h(11)), event('a', h(9), h(10))])).toEqual({
      a: [0, 2],
      b: [1, 2],
    });
  });

  it('puts the longest first when two events start together', () => {
    expect(layout([event('short', h(9), h(10)), event('long', h(9), h(12))])).toEqual({
      long: [0, 2],
      short: [1, 2],
    });
  });

  it('keeps touching events on the whole width', () => {
    expect(layout([event('a', h(9), h(10)), event('b', h(10), h(11))])).toEqual({
      a: [0, 1],
      b: [0, 1],
    });
  });

  it('reuses a freed column within a chain of overlaps', () => {
    // a overlaps b, b overlaps c, c starts once a has ended
    expect(
      layout([event('a', h(9), h(10)), event('b', h(9, 30), h(11)), event('c', h(10), h(12))]),
    ).toEqual({ a: [0, 2], b: [1, 2], c: [0, 2] });
  });

  it('shares the width of a long event with the short ones it overlaps', () => {
    expect(
      layout([
        event('school', h(8, 30), h(16, 30)),
        event('judo', h(15, 45), h(17)),
        event('snack', h(10), h(10, 30)),
        event('later', h(17), h(18)),
      ]),
    ).toEqual({ school: [0, 2], snack: [1, 2], judo: [1, 2], later: [0, 1] });
  });

  describe('with a minimum block duration', () => {
    it('keeps a block that fits at scale on the whole width', () => {
      expect(layout([event('a', h(9), h(9, 15)), event('b', h(9, 15), h(10))], 13)).toEqual({
        a: [0, 1],
        b: [0, 1],
      });
    });

    it('puts the next event beside a block drawn taller', () => {
      expect(layout([event('a', h(9), h(9, 15)), event('b', h(9, 15), h(10))], 33)).toEqual({
        a: [0, 2],
        b: [1, 2],
      });
    });

    it('moves a block up at the end of the range, beside the event before', () => {
      expect(
        layout([event('a', h(19), h(19, 50)), event('b', h(19, 50), h(20))], 33, h(20)),
      ).toEqual({ a: [0, 2], b: [1, 2] });
    });
  });
});
