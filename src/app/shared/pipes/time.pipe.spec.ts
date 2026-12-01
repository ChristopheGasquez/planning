import { TestBed } from '@angular/core/testing';
import { TranslocoService } from '@jsverse/transloco';
import { BehaviorSubject } from 'rxjs';

import { TimePipe } from './time.pipe';

describe('TimePipe', () => {
  const lang = new BehaviorSubject('fr');

  function create(): TimePipe {
    TestBed.configureTestingModule({
      providers: [{ provide: TranslocoService, useValue: { langChanges$: lang } }],
    });
    return TestBed.runInInjectionContext(() => new TimePipe());
  }

  it.each([
    { lang: 'fr', time: '16\u00a0h\u00a030' },
    { lang: 'en', time: '16:30' },
  ])('formats the time in $lang', ({ lang: value, time }) => {
    lang.next(value);

    expect(create().transform(990)).toBe(time);
  });

  it('follows a change of language', () => {
    lang.next('fr');
    const pipe = create();

    lang.next('en');

    expect(pipe.transform(990)).toBe('16:30');
  });
});
