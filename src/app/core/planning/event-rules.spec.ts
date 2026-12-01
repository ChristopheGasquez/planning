import { dragTo, edgeScroll, eventErrors, moveBy, slotAt } from './event-rules';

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

  it('keeps at least 15 minutes inside the range', () => {
    expect(moveBy(snack, 20, range)).toEqual({ startMinute: h(17, 37), endMinute: h(18) });
  });

  it('does not cut an event under 15 minutes any further', () => {
    const cut = { startMinute: h(17, 37), endMinute: h(18) };
    expect(moveBy(cut, 3, range)).toEqual(cut);
  });

  it('never cuts an event shorter than 15 minutes', () => {
    const short = { startMinute: h(17), endMinute: h(17, 10) };
    expect(moveBy(short, 10, range)).toEqual({ startMinute: h(17, 45), endMinute: h(17, 55) });
  });
});

describe('eventErrors', () => {
  const planning = { ...range, days: [1, 2, 3, 4, 5] };
  const valid = { days: [1], title: 'École', startMinute: h(8, 30), endMinute: h(16, 30) };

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
    expect(eventErrors({ ...valid, days: [1, 6] }, planning)).toEqual(['outsideDays']);
  });
});

describe('dragTo', () => {
  // Friday to Monday; 100 px wide days, 1 px per minute (a step is 15 px)
  const days = [5, 6, 7, 1];
  const grid = { columnWidth: 100, minuteHeight: 1 };
  const snack = { day: 5, startMinute: h(16, 7), endMinute: h(17, 7) };

  it('stays in place for a short move', () => {
    expect(dragTo(snack, days, range, { x: 40, y: 7 }, grid)).toEqual(snack);
  });

  it('moves to the nearest day and step, the exact minutes kept', () => {
    expect(dragTo(snack, days, range, { x: 160, y: 8 }, grid)).toEqual({
      day: 7,
      startMinute: h(16, 22),
      endMinute: h(17, 22),
    });
  });

  it('keeps the event in the planning days, past Sunday', () => {
    expect(dragTo(snack, days, range, { x: 900, y: 0 }, grid).day).toBe(1);
    expect(dragTo(snack, days, range, { x: -300, y: 0 }, grid).day).toBe(5);
  });

  it('cuts the duration at the range end, down to 15 minutes', () => {
    expect(dragTo(snack, days, range, { x: 0, y: 600 }, grid)).toEqual({
      day: 5,
      startMinute: h(17, 37),
      endMinute: h(18),
    });
  });
});

describe('edgeScroll', () => {
  // 400 x 200 px: 60 px edges across (15 %), 32 px edges down (the minimum)
  const area = { left: 0, right: 400, top: 0, bottom: 200 };
  const middle = { x: 200, y: 100 };

  it('scrolls nowhere in the middle', () => {
    expect(edgeScroll({ x: 250, y: 120 }, middle, area)).toEqual({ x: 0, y: 0 });
  });

  it('scrolls toward the edge the pointer moved to', () => {
    expect(edgeScroll({ x: 350, y: 100 }, middle, area)).toEqual({ x: 1, y: 0 });
    expect(edgeScroll({ x: 50, y: 100 }, middle, area)).toEqual({ x: -1, y: 0 });
    expect(edgeScroll({ x: 200, y: 170 }, middle, area)).toEqual({ x: 0, y: 1 });
    expect(edgeScroll({ x: 200, y: 30 }, middle, area)).toEqual({ x: 0, y: -1 });
    expect(edgeScroll({ x: 380, y: 190 }, middle, area)).toEqual({ x: 1, y: 1 });
  });

  it('keeps scrolling past the edges', () => {
    expect(edgeScroll({ x: 450, y: -20 }, middle, area)).toEqual({ x: 1, y: -1 });
  });

  it('has edges of at least 32 px', () => {
    expect(edgeScroll({ x: 200, y: 167 }, middle, area).y).toBe(0);
    expect(edgeScroll({ x: 200, y: 169 }, middle, area).y).toBe(1);
  });

  it('does not scroll for a block picked up at an edge, until the pointer moves toward it', () => {
    const picked = { x: 380, y: 100 };
    expect(edgeScroll(picked, picked, area)).toEqual({ x: 0, y: 0 });
    expect(edgeScroll({ x: 370, y: 100 }, picked, area)).toEqual({ x: 0, y: 0 });
    expect(edgeScroll({ x: 385, y: 100 }, picked, area)).toEqual({ x: 1, y: 0 });
  });
});
