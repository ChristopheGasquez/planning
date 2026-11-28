import { formatDuration, formatTime, fromTimeInput, snapDown, toTimeInput } from './time';

const h = (hours: number, minutes = 0) => hours * 60 + minutes;

describe('formatTime', () => {
  it.each([
    { minute: h(8), fr: '8 h', en: '8:00' },
    { minute: h(16, 30), fr: '16 h 30', en: '16:30' },
    { minute: h(10, 7), fr: '10 h 07', en: '10:07' },
    { minute: 0, fr: '0 h', en: '0:00' },
    { minute: h(24), fr: '24 h', en: '24:00' },
  ])('formats $minute minutes', ({ minute, fr, en }) => {
    expect(formatTime(minute, 'fr')).toBe(fr);
    expect(formatTime(minute, 'en')).toBe(en);
  });
});

describe('snapDown', () => {
  it.each([
    { minute: h(8, 32), snapped: h(8, 30) },
    { minute: h(8, 30), snapped: h(8, 30) },
    { minute: h(17, 44), snapped: h(17, 30) },
    { minute: h(17, 45), snapped: h(17, 45) },
  ])('snaps $minute to $snapped', ({ minute, snapped }) => {
    expect(snapDown(minute)).toBe(snapped);
  });
});

describe('fromTimeInput', () => {
  it('reads the input value in minutes', () => {
    expect(fromTimeInput('08:30')).toBe(h(8, 30));
    expect(fromTimeInput('00:00')).toBe(0);
  });

  it('reads 00:00 as midnight at the end of the day for an end', () => {
    expect(fromTimeInput('00:00', true)).toBe(h(24));
    expect(fromTimeInput('18:00', true)).toBe(h(18));
  });
});

describe('toTimeInput', () => {
  it.each([
    { minute: h(8, 30), value: '08:30' },
    { minute: h(17, 5), value: '17:05' },
    { minute: 0, value: '00:00' },
    { minute: h(24), value: '00:00' },
  ])('writes $minute minutes as $value', ({ minute, value }) => {
    expect(toTimeInput(minute)).toBe(value);
  });
});

describe('formatDuration', () => {
  it.each([
    [45, 'fr', '45 min'],
    [120, 'fr', '2 h'],
    [75, 'fr', '1 h 15'],
    [65, 'fr', '1 h 05'],
    [75, 'en', '1 h 15 min'],
    [120, 'en', '2 h'],
  ])('shows %i minutes in %s as %s', (minutes, lang, text) => {
    expect(formatDuration(minutes, lang)).toBe(text);
  });
});
