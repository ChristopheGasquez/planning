import { eventErrors, moveBy, slotAt } from './event-rules';

const h = (hours: number, minutes = 0) => hours * 60 + minutes;
const range = { startMinute: h(8), endMinute: h(18) };

describe('slotAt', () => {
  it('proposes one hour from the snapped click', () => {
    expect(slotAt(h(8, 32), range)).toEqual({ startMinute: h(8, 30), endMinute: h(9, 30) });
  });

  it('cuts the slot at the range end', () => {
    expect(slotAt(h(17, 40), range)).toEqual({ startMinute: h(17, 30), endMinute: h(18) });
  });

  it('never starts before the range', () => {
    const offRange = { startMinute: h(8, 10), endMinute: h(18) };
    expect(slotAt(h(8, 12), offRange)).toEqual({ startMinute: h(8, 10), endMinute: h(9, 10) });
  });
});

describe('moveBy', () => {
  const snack = { startMinute: h(16, 7), endMinute: h(17, 7) };

  it('keeps the exact minutes', () => {
    expect(moveBy(snack, 1, range)).toEqual({ startMinute: h(16, 22), endMinute: h(17, 22) });
  });

  it('cuts the duration at the range end', () => {
    expect(moveBy(snack, 4, range)).toEqual({ startMinute: h(17, 7), endMinute: h(18) });
  });

  it('keeps the cut duration when moved back', () => {
    const cut = { startMinute: h(17, 7), endMinute: h(18) };
    expect(moveBy(cut, -2, range)).toEqual({ startMinute: h(16, 37), endMinute: h(17, 30) });
  });

  it('stops at the range start without changing the duration', () => {
    const event = { startMinute: h(9, 7), endMinute: h(10, 7) };
    expect(moveBy(event, -10, range)).toEqual({ startMinute: h(8, 7), endMinute: h(9, 7) });
  });

  it('keeps the start inside the range', () => {
    expect(moveBy(snack, 20, range)).toEqual({ startMinute: h(17, 52), endMinute: h(18) });
  });
});

describe('eventErrors', () => {
  const planning = { ...range, days: [1, 2, 3, 4, 5] };
  const valid = { day: 1, title: 'École', startMinute: h(8, 30), endMinute: h(16, 30) };

  it('accepts a valid event', () => {
    expect(eventErrors(valid, planning)).toEqual([]);
  });

  it('requires a title', () => {
    expect(eventErrors({ ...valid, title: '  ' }, planning)).toEqual(['titleRequired']);
  });

  it('requires the end after the start', () => {
    expect(eventErrors({ ...valid, startMinute: h(9), endMinute: h(8) }, planning)).toEqual([
      'endNotAfterStart',
    ]);
    expect(eventErrors({ ...valid, endMinute: h(8, 30) }, planning)).toEqual(['endNotAfterStart']);
  });

  it('rejects an event outside the range', () => {
    expect(eventErrors({ ...valid, endMinute: h(18, 30) }, planning)).toEqual(['outOfRange']);
    expect(eventErrors({ ...valid, startMinute: h(7, 45) }, planning)).toEqual(['outOfRange']);
  });

  it('rejects a day outside the planning', () => {
    expect(eventErrors({ ...valid, day: 6 }, planning)).toEqual(['outsideDays']);
  });
});
