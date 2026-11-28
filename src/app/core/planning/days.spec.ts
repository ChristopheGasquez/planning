import { planningDays } from './days';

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
