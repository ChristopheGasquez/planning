import { Planning, PlanningDraft, PlanningEvent } from '../models/planning.model';
import { copyRequest, createRequest, hasImpacts, structureImpacts } from './structure-impacts';

const h = (hours: number, minutes = 0) => hours * 60 + minutes;

function event(id: string, day: number, start: number, end: number, categoryId: string | null) {
  return {
    id,
    days: [day],
    startMinute: start,
    endMinute: end,
    title: id,
    categoryId,
    location: null,
    description: null,
    createdAt: '',
    updatedAt: '',
  } satisfies PlanningEvent;
}

// Monday to Friday, 8 h – 18 h
const school = event('school', 1, h(8, 30), h(16, 30), 'cat-school');
const judo = event('judo', 3, h(16, 30), h(17, 30), 'cat-sport');
const drawing = event('drawing', 1, h(17, 15), h(17, 45), null);
const snack = event('snack', 5, h(16), h(17), 'cat-music');
const pool = event('pool', 5, h(17, 30), h(18), 'cat-sport');

const planning: Planning = {
  id: 'p1',
  name: 'Planning Lucas',
  firstDay: 1,
  dayCount: 5,
  startMinute: h(8),
  endMinute: h(18),
  createdAt: '',
  updatedAt: '',
  categories: [
    { id: 'cat-school', name: 'École', color: 3, position: 0 },
    { id: 'cat-sport', name: 'Sport', color: 1, position: 1 },
    { id: 'cat-music', name: 'Musique', color: 4, position: 2 },
  ],
  events: [school, judo, drawing, snack, pool],
};

const unchanged: PlanningDraft = {
  name: planning.name,
  firstDay: 1,
  dayCount: 5,
  startMinute: h(8),
  endMinute: h(18),
  categories: planning.categories.map(({ id, name, color }) => ({ id, name, color })),
};

describe('structureImpacts', () => {
  it('finds nothing when the structure is unchanged', () => {
    expect(structureImpacts(planning, unchanged)).toEqual({
      removedDays: [],
      removedByDays: [],
      removedByRange: [],
      shortened: [],
      removedCategories: [],
    });
  });

  it('lists the events of the removed days', () => {
    const impacts = structureImpacts(planning, { ...unchanged, dayCount: 4 });

    expect(impacts.removedDays).toEqual([5]);
    expect(impacts.removedByDays).toEqual([
      { event: snack, day: 5 },
      { event: pool, day: 5 },
    ]);
  });

  it('removes or cuts the events outside a reduced range', () => {
    const impacts = structureImpacts(planning, { ...unchanged, endMinute: h(17) });

    expect(impacts.removedByRange).toEqual([
      { event: drawing, days: [1] },
      { event: pool, days: [5] },
    ]);
    expect(impacts.shortened).toEqual([
      { event: judo, days: [3], startMinute: h(16, 30), endMinute: h(17) },
    ]);
  });

  it('cuts at the new range start too', () => {
    const impacts = structureImpacts(planning, { ...unchanged, startMinute: h(9) });

    expect(impacts.shortened).toEqual([
      { event: school, days: [1], startMinute: h(9), endMinute: h(16, 30) },
    ]);
  });

  it('finds nothing when the range grows', () => {
    const impacts = structureImpacts(planning, {
      ...unchanged,
      startMinute: h(7),
      endMinute: h(19),
    });

    expect(impacts.removedByRange).toEqual([]);
    expect(impacts.shortened).toEqual([]);
  });

  it('lists an event of a removed day once, even outside the range', () => {
    const impacts = structureImpacts(planning, {
      ...unchanged,
      dayCount: 4,
      endMinute: h(17),
    });

    expect(impacts.removedByDays).toEqual([
      { event: snack, day: 5 },
      { event: pool, day: 5 },
    ]);
    expect(impacts.removedByRange).toEqual([{ event: drawing, days: [1] }]);
  });

  it('removes a series only with its last day', () => {
    const series = { ...event('series', 1, h(16), h(17), null), days: [1, 5] };
    const friday = { ...event('friday', 5, h(9), h(10), null), days: [5] };
    const impacts = structureImpacts(
      { ...planning, events: [series, friday] },
      { ...unchanged, dayCount: 4, endMinute: h(16, 30) },
    );

    expect(impacts.removedByDays).toEqual([
      { event: series, day: 5 },
      { event: friday, day: 5 },
    ]);
    // The range applies to the days it keeps
    expect(impacts.shortened).toEqual([
      { event: series, days: [1], startMinute: h(16), endMinute: h(16, 30) },
    ]);
  });

  it('follows a sequence that wraps past Sunday', () => {
    // Wednesday to Monday
    const impacts = structureImpacts(planning, { ...unchanged, firstDay: 3, dayCount: 6 });

    expect(impacts.removedDays).toEqual([2]);
    expect(impacts.removedByDays).toEqual([]);
  });

  it('lists the removed categories', () => {
    const impacts = structureImpacts(planning, {
      ...unchanged,
      categories: [unchanged.categories[0], { name: 'Danse', color: 2 }],
    });

    expect(impacts.removedCategories.map((category) => category.id)).toEqual([
      'cat-sport',
      'cat-music',
    ]);
  });
});

describe('hasImpacts', () => {
  it('needs no alert when nothing is removed or cut', () => {
    expect(hasImpacts(structureImpacts(planning, unchanged))).toBe(false);
  });

  it.each([
    { change: 'a removed day', draft: { ...unchanged, dayCount: 4 } },
    { change: 'a reduced range', draft: { ...unchanged, endMinute: h(17) } },
    { change: 'a later start', draft: { ...unchanged, startMinute: h(9) } },
    { change: 'a removed category', draft: { ...unchanged, categories: [] } },
  ])('needs the alert for $change', ({ draft }) => {
    expect(hasImpacts(structureImpacts(planning, draft))).toBe(true);
  });

  it('needs no alert for a removed day without events', () => {
    expect(
      hasImpacts(structureImpacts({ ...planning, events: [] }, { ...unchanged, dayCount: 4 })),
    ).toBe(false);
  });
});

describe('createRequest', () => {
  it('creates the categories without their id', () => {
    expect(createRequest(unchanged).categories).toEqual([
      { name: 'École', color: 3 },
      { name: 'Sport', color: 1 },
      { name: 'Musique', color: 4 },
    ]);
  });
});

describe('copyRequest', () => {
  const draft: PlanningDraft = { ...unchanged, name: 'Copie de Planning Lucas' };

  it('copies the structure without events', () => {
    expect(copyRequest(planning, draft, false)).toEqual({
      name: 'Copie de Planning Lucas',
      firstDay: 1,
      dayCount: 5,
      startMinute: h(8),
      endMinute: h(18),
      categories: [
        { name: 'École', color: 3 },
        { name: 'Sport', color: 1 },
        { name: 'Musique', color: 4 },
      ],
    });
  });

  it('copies every event with its category index', () => {
    const request = copyRequest(planning, draft, true);

    expect(request.events?.map((copy) => [copy.title, copy.categoryIndex])).toEqual([
      ['school', 0],
      ['judo', 1],
      ['drawing', null],
      ['snack', 2],
      ['pool', 1],
    ]);
    expect(request.events?.[0]).toEqual({
      days: [1],
      startMinute: h(8, 30),
      endMinute: h(16, 30),
      title: 'school',
      categoryIndex: 0,
      location: null,
      description: null,
    });
  });

  it('follows the order of the draft categories', () => {
    const reordered = { ...draft, categories: [...draft.categories].reverse() };

    const request = copyRequest(planning, reordered, true);

    expect(request.events?.map((copy) => copy.categoryIndex)).toEqual([2, 1, null, 0, 1]);
  });

  it('turns the events of a removed category to "Non définie"', () => {
    const request = copyRequest(
      planning,
      { ...draft, categories: draft.categories.slice(0, 2) },
      true,
    );

    expect(request.events?.find((copy) => copy.title === 'snack')?.categoryIndex).toBeNull();
  });

  it('applies the save rules to the events', () => {
    const request = copyRequest(planning, { ...draft, dayCount: 4, endMinute: h(17) }, true);

    expect(request.events?.map((copy) => [copy.title, copy.startMinute, copy.endMinute])).toEqual([
      ['school', h(8, 30), h(16, 30)],
      ['judo', h(16, 30), h(17)],
    ]);
  });
  it('copies a series on the days it keeps', () => {
    const series = { ...event('series', 1, h(16), h(17), null), days: [1, 3, 5] };
    const friday = { ...event('friday', 5, h(9), h(10), null), days: [5] };

    const request = copyRequest(
      { ...planning, events: [series, friday] },
      { ...draft, dayCount: 4 },
      true,
    );

    expect(request.events?.map((copy) => [copy.title, copy.days])).toEqual([['series', [1, 3]]]);
  });
});
