import { formatTime, snapDown } from './time';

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
