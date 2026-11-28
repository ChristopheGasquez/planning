import { TestBed } from '@angular/core/testing';
import { TranslocoService } from '@jsverse/transloco';

import { TimePipe } from './time.pipe';

describe('TimePipe', () => {
  it.each([
    { lang: 'fr', time: '16 h 30' },
    { lang: 'en', time: '16:30' },
  ])('formats the time in $lang', ({ lang, time }) => {
    TestBed.configureTestingModule({
      providers: [{ provide: TranslocoService, useValue: { getActiveLang: () => lang } }],
    });

    const pipe = TestBed.runInInjectionContext(() => new TimePipe());

    expect(pipe.transform(990)).toBe(time);
  });
});
