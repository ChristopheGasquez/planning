import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TranslocoConfig, TranslocoTestingModule } from '@jsverse/transloco';

import { i18nConfig } from '../../app.config';
import { LanguageService } from '../../core/services/language.service';
import { PublicLayout } from './public-layout';

describe('PublicLayout', () => {
  beforeEach(() => {
    // jsdom speaks English: the texts below are French
    localStorage.setItem('language', 'fr');
  });

  afterEach(() => localStorage.clear());

  async function render(
    config: Partial<TranslocoConfig> = { availableLangs: ['fr'], defaultLang: 'fr' },
  ) {
    await TestBed.configureTestingModule({
      imports: [
        PublicLayout,
        TranslocoTestingModule.forRoot({
          langs: {
            fr: {
              header: { title: 'Plannings' },
              language: {
                label: 'Langue',
                current: 'Langue : {{ name }}',
                system: 'Automatique',
                fr: 'Français',
                en: 'English',
              },
            },
            en: { header: { title: 'Schedules' } },
          },
          translocoConfig: config,
        }),
      ],
      providers: [provideRouter([])],
    }).compileComponents();
    const fixture = TestBed.createComponent(PublicLayout);
    await fixture.whenStable();
    return { fixture, element: fixture.nativeElement as HTMLElement };
  }

  it('renders the page inside main', async () => {
    expect((await render()).element.querySelector('main router-outlet')).toBeTruthy();
  });

  it('shows the brand in the header', async () => {
    expect((await render()).element.querySelector('header')?.textContent).toContain('Plannings');
  });

  it('lets a visitor choose the language', async () => {
    const { fixture, element } = await render();
    const button = element.querySelector<HTMLButtonElement>('header button')!;
    expect(button.textContent?.trim()).toBe('Français');
    expect(button.getAttribute('aria-label')).toBe('Langue : Français');

    button.click();
    await fixture.whenStable();
    // The menu is rendered in the CDK overlay, outside the component
    const items = [...document.querySelectorAll<HTMLButtonElement>('[role="menuitemradio"]')];
    expect(items.map((item) => item.getAttribute('aria-checked'))).toEqual([
      'false',
      'true',
      'false',
    ]);

    items[2].click();
    await fixture.whenStable();

    expect(TestBed.inject(LanguageService).language()).toBe('en');
  });

  it('translates the page again in the chosen language', async () => {
    const { fixture, element } = await render(i18nConfig);

    TestBed.inject(LanguageService).language.set('en');
    await fixture.whenStable();

    expect(element.querySelector('.public-layout__brand')?.textContent?.trim()).toBe('Schedules');
  });
});
