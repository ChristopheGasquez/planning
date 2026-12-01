import { TestBed } from '@angular/core/testing';
import { TranslocoService } from '@jsverse/transloco';

import { LanguageService } from './language.service';

describe('LanguageService', () => {
  const setActiveLang = vi.fn();

  afterEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
    setActiveLang.mockReset();
  });

  function create(browserLanguage = 'fr-FR'): LanguageService {
    vi.spyOn(navigator, 'language', 'get').mockReturnValue(browserLanguage);
    vi.spyOn(navigator, 'languages', 'get').mockReturnValue([browserLanguage]);
    TestBed.configureTestingModule({
      providers: [{ provide: TranslocoService, useValue: { setActiveLang } }],
    });
    const service = TestBed.inject(LanguageService);
    TestBed.tick();
    return service;
  }

  it.each([
    { browser: 'en-US', lang: 'en' },
    { browser: 'fr-FR', lang: 'fr' },
    { browser: 'de-DE', lang: 'fr' },
  ])('follows the browser ($browser) when nothing is stored', ({ browser, lang }) => {
    const service = create(browser);

    expect(service.language()).toBe('system');
    expect(service.lang()).toBe(lang);
    expect(setActiveLang).toHaveBeenCalledWith(lang);
    expect(document.documentElement.lang).toBe(lang);
  });

  it('applies the stored language at once, before any effect runs', () => {
    localStorage.setItem('language', 'en');
    vi.spyOn(navigator, 'language', 'get').mockReturnValue('fr-FR');
    TestBed.configureTestingModule({
      providers: [{ provide: TranslocoService, useValue: { setActiveLang } }],
    });

    const service = TestBed.inject(LanguageService);

    expect(service.lang()).toBe('en');
    expect(setActiveLang).toHaveBeenCalledWith('en');
  });

  it('falls back to the browser on an unknown stored language', () => {
    localStorage.setItem('language', 'de');

    expect(create().language()).toBe('system');
  });

  it('applies and stores a chosen language', () => {
    const service = create();

    service.language.set('en');
    TestBed.tick();

    expect(setActiveLang).toHaveBeenLastCalledWith('en');
    expect(document.documentElement.lang).toBe('en');
    expect(localStorage.getItem('language')).toBe('en');
  });

  it('forgets the choice when going back to the browser language', () => {
    localStorage.setItem('language', 'en');
    const service = create('fr-FR');

    service.language.set('system');
    TestBed.tick();

    expect(setActiveLang).toHaveBeenLastCalledWith('fr');
    expect(localStorage.getItem('language')).toBeNull();
  });
});
