import { dayCountBetween, lastDay, planningDays } from './days';

describe('planningDays', () => {
  it.each([
    { firstDay: 1, dayCount: 5, days: [1, 2, 3, 4, 5] },
    { firstDay: 2, dayCount: 6, days: [2, 3, 4, 5, 6, 7] },
    { firstDay: 1, dayCount: 7, days: [1, 2, 3, 4, 5, 6, 7] },
    { firstDay: 7, dayCount: 1, days: [7] },
  ])('lists $dayCount days from day $firstDay', ({ firstDay, dayCount, days }) => {
    expect(planningDays(firstDay, dayCount)).toEqual(days);
  });

  it('wraps past Sunday', () => {
    expect(planningDays(5, 4)).toEqual([5, 6, 7, 1]);
    expect(planningDays(3, 7)).toEqual([3, 4, 5, 6, 7, 1, 2]);
  });
});

describe('lastDay', () => {
  it.each([
    { firstDay: 1, dayCount: 5, last: 5 },
    { firstDay: 5, dayCount: 4, last: 1 },
    { firstDay: 3, dayCount: 7, last: 2 },
    { firstDay: 7, dayCount: 1, last: 7 },
  ])(
    'ends a $dayCount day sequence from day $firstDay on day $last',
    ({ firstDay, dayCount, last }) => {
      expect(lastDay(firstDay, dayCount)).toBe(last);
    },
  );
});

describe('dayCountBetween', () => {
  it.each([
    { firstDay: 1, last: 5, count: 5 },
    { firstDay: 5, last: 1, count: 4 },
    { firstDay: 3, last: 2, count: 7 },
    { firstDay: 4, last: 4, count: 1 },
  ])('counts $count days from day $firstDay to day $last', ({ firstDay, last, count }) => {
    expect(dayCountBetween(firstDay, last)).toBe(count);
  });
});
