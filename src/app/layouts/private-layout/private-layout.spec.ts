import { TestBed } from '@angular/core/testing';
import { Component, signal } from '@angular/core';
import { provideRouter, Router } from '@angular/router';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { Subject, throwError } from 'rxjs';

@Component({ template: '' })
class Page {}

import { version } from '../../../../package.json';
import { MeResponse } from '../../core/models/me.model';
import { AuthService } from '../../core/services/auth.service';
import { LanguageService } from '../../core/services/language.service';
import { ProgressService } from '../../core/services/progress.service';
import { ThemeService } from '../../core/services/theme.service';
import { RoutedDialog } from '../../shared/components/routed-dialog/routed-dialog';
import { PrivateLayout } from './private-layout';

describe('PrivateLayout', () => {
  const logout = vi.fn();
  // Holds a navigation until released
  let gate: Promise<boolean>;
  let release: (allowed: boolean) => void;

  async function render() {
    await TestBed.configureTestingModule({
      imports: [
        PrivateLayout,
        TranslocoTestingModule.forRoot({
          langs: {
            fr: {
              header: {
                title: 'Plannings',
                account: 'Compte : {{ name }}',
                profile: 'Mon profil',
                logout: 'Se déconnecter',
                settings: 'Paramètres',
                accountSection: 'Compte',
              },
              common: { skipToContent: 'Aller au contenu' },
              theme: { label: 'Thème', system: 'Automatique', kids: 'Enfant', pop: 'Pop' },
              language: { label: 'Langue', system: 'Automatique', fr: 'Français', en: 'English' },
            },
          },
          translocoConfig: { availableLangs: ['fr'], defaultLang: 'fr' },
        }),
      ],
      providers: [
        provideRouter([
          { path: 'slow', canActivate: [() => gate], component: Page },
          {
            path: 'grid',
            component: Page,
            data: { compactHeader: true },
            children: [
              {
                path: 'dialog',
                component: RoutedDialog,
                data: { dialog: () => Promise.resolve(Page) },
              },
            ],
          },
          { path: 'list', component: Page },
        ]),
        {
          provide: AuthService,
          useValue: {
            currentUser: () => ({ name: 'alice', email: 'alice@example.com' }) as MeResponse,
            profileUrl: 'https://admin.test/me',
            logout,
          },
        },
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(PrivateLayout);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    const avatar = element.querySelector<HTMLButtonElement>('.private-layout__avatar')!;

    // The menu is rendered in the CDK overlay, outside the component
    async function openMenu() {
      avatar.click();
      await fixture.whenStable();
      const menu = document.querySelector<HTMLElement>('.account-menu')!;
      const [themeItem, languageItem, logoutItem] =
        menu.querySelectorAll<HTMLButtonElement>('button.menu__item');
      return {
        menu,
        themeItem,
        languageItem,
        profileLink: menu.querySelector<HTMLAnchorElement>('a.menu__item')!,
        logoutItem,
      };
    }

    // Opened from its item of the account menu, in the overlay as well
    async function openSubmenu(item: 'themeItem' | 'languageItem') {
      (await openMenu())[item].click();
      await fixture.whenStable();
      const submenu = document.querySelector<HTMLElement>('.account-submenu')!;
      return [...submenu.querySelectorAll<HTMLButtonElement>('[role="menuitemradio"]')];
    }

    return { fixture, element, avatar, openMenu, openSubmenu };
  }

  beforeEach(() => {
    gate = new Promise((resolve) => (release = resolve));
    // jsdom speaks English: the texts above are French
    localStorage.setItem('language', 'fr');
  });

  afterEach(() => {
    vi.resetAllMocks();
    localStorage.clear();
    document.documentElement.removeAttribute('data-theme');
  });

  it('lays itself out as a full-height column', async () => {
    const { fixture } = await render();

    // Styled from its own stylesheet: the host class alone would never match
    expect(getComputedStyle(fixture.nativeElement as HTMLElement).display).toBe('flex');
  });

  it('shows the app name and the user initial', async () => {
    const { element, avatar } = await render();

    expect(element.querySelector('.private-layout__brand')?.textContent).toContain('Plannings');
    expect(avatar.textContent?.trim()).toBe('A');
    expect(avatar.getAttribute('aria-label')).toBe('Compte : alice');
  });

  it('opens the account menu with the user name and email', async () => {
    const { openMenu } = await render();

    const { menu } = await openMenu();

    expect(menu.textContent).toContain('alice');
    expect(menu.textContent).toContain('alice@example.com');
  });

  it('groups the items under Paramètres and Compte', async () => {
    const { openMenu } = await render();

    const { menu, themeItem, languageItem, profileLink, logoutItem } = await openMenu();
    const groups = [...menu.querySelectorAll<HTMLElement>('[role="group"]')];

    expect(groups.map((group) => group.getAttribute('aria-label'))).toEqual([
      'Paramètres',
      'Compte',
    ]);
    expect(groups[0].contains(themeItem) && groups[0].contains(languageItem)).toBe(true);
    expect(groups[1].contains(profileLink) && groups[1].contains(logoutItem)).toBe(true);
  });

  it('shows the app version at the bottom', async () => {
    const { openMenu } = await render();

    const { menu } = await openMenu();

    expect(menu.lastElementChild?.textContent?.trim()).toBe(`Plannings v${version}`);
  });

  it('links to the admin profile', async () => {
    const { openMenu } = await render();

    const { profileLink } = await openMenu();

    expect(profileLink.textContent).toContain('Mon profil');
    expect(profileLink.getAttribute('href')).toBe('https://admin.test/me');
  });

  it('shows the current theme and language on their items, which open a submenu', async () => {
    localStorage.setItem('theme', 'kids');
    const { openMenu } = await render();

    const { themeItem, languageItem } = await openMenu();

    expect(themeItem.textContent).toContain('Thème');
    expect(themeItem.querySelector('.account-menu__value')?.textContent?.trim()).toBe('Enfant');
    expect(themeItem.getAttribute('aria-haspopup')).toBe('menu');
    // The submenu opens on the left of the account menu, on the right edge
    expect(themeItem.firstElementChild?.tagName).toBe('APP-CHEVRON-LEFT-ICON');
    expect(languageItem.textContent).toContain('Langue');
    expect(languageItem.querySelector('.account-menu__value')?.textContent?.trim()).toBe(
      'Français',
    );
  });

  it('lists every theme in its submenu and checks the current one', async () => {
    localStorage.setItem('theme', 'kids');
    const { openSubmenu } = await render();

    const themeItems = await openSubmenu('themeItem');

    expect(themeItems).toHaveLength(5);
    expect(themeItems.at(-1)?.textContent?.trim()).toBe('Pop');
    expect(themeItems.map((item) => item.getAttribute('aria-checked'))).toEqual([
      'false',
      'false',
      'false',
      'true',
      'false',
    ]);
  });

  it('switches the theme from its submenu', async () => {
    const { fixture, openSubmenu } = await render();

    const themeItems = await openSubmenu('themeItem');
    themeItems[2].click();
    await fixture.whenStable();

    expect(TestBed.inject(ThemeService).theme()).toBe('elegant-dark');
    expect(document.documentElement.getAttribute('data-theme')).toBe('elegant-dark');
  });

  it('switches the language from its submenu', async () => {
    const { fixture, openSubmenu } = await render();

    const languageItems = await openSubmenu('languageItem');
    expect(languageItems.map((item) => item.textContent?.trim())).toEqual([
      'Automatique',
      'Français',
      'English',
    ]);
    expect(languageItems[1].getAttribute('aria-checked')).toBe('true');

    languageItems[2].click();
    await fixture.whenStable();

    expect(TestBed.inject(LanguageService).language()).toBe('en');
    expect(document.documentElement.lang).toBe('en');
  });

  it('disables the logout item while logging out', async () => {
    const response = new Subject<void>();
    logout.mockReturnValue(response);
    const { fixture, openMenu } = await render();

    (await openMenu()).logoutItem.click();
    await fixture.whenStable();
    expect(logout).toHaveBeenCalled();
    const { logoutItem } = await openMenu();
    expect(logoutItem.getAttribute('aria-disabled')).toBe('true');

    response.complete();
    await fixture.whenStable();
    expect(logoutItem.getAttribute('aria-disabled')).not.toBe('true');
  });

  it('lets the user retry when the logout fails', async () => {
    logout.mockReturnValue(throwError(() => new Error('network')));
    const { fixture, openMenu } = await render();

    (await openMenu()).logoutItem.click();
    await fixture.whenStable();

    expect((await openMenu()).logoutItem.getAttribute('aria-disabled')).not.toBe('true');
  });

  it('gives way on mobile to the header of a page that has its own', async () => {
    const { fixture, element } = await render();
    const header = element.querySelector('.private-layout__header')!;

    await TestBed.inject(Router).navigateByUrl('/grid');
    await fixture.whenStable();
    expect(header.classList).toContain('private-layout__header--page');

    await TestBed.inject(Router).navigateByUrl('/list');
    await fixture.whenStable();
    expect(header.classList).not.toContain('private-layout__header--page');
  });

  it('shows a progress bar while navigating', async () => {
    const { fixture, element } = await render();
    const progress = () => element.querySelector('[role="progressbar"]');
    expect(progress()).toBeNull();

    // The navigation is pending: whenStable() would wait for its end
    const navigation = TestBed.inject(Router).navigateByUrl('/slow');
    await vi.waitFor(() => {
      TestBed.tick();
      expect(progress()).not.toBeNull();
    });

    release(true);
    await navigation;
    await fixture.whenStable();
    expect(progress()).toBeNull();
  });

  it('shows the progress bar while a page loads', async () => {
    const { fixture, element } = await render();
    const loading = signal(true);
    TestBed.runInInjectionContext(() => TestBed.inject(ProgressService).track(loading));

    await fixture.whenStable();
    expect(element.querySelector('[role="progressbar"]')).not.toBeNull();

    loading.set(false);
    await fixture.whenStable();
    expect(element.querySelector('[role="progressbar"]')).toBeNull();
  });

  describe('focus', () => {
    async function renderAttached() {
      const rendered = await render();
      // Focus needs the element in the document
      document.body.appendChild(rendered.element);
      onTestFinished(() => rendered.element.remove());
      const main = rendered.element.querySelector<HTMLElement>('main')!;
      const navigate = async (url: string) => {
        await TestBed.inject(Router).navigateByUrl(url);
        await rendered.fixture.whenStable();
      };
      return { ...rendered, main, navigate };
    }

    it('skips to the content from the skip link', async () => {
      const { element, main } = await renderAttached();
      const link = element.querySelector<HTMLAnchorElement>('.private-layout__skip')!;

      expect(link.textContent?.trim()).toBe('Aller au contenu');
      link.click();

      expect(document.activeElement).toBe(main);
    });

    it('focuses the content on a new page', async () => {
      const { main, navigate } = await renderAttached();
      await navigate('/list');
      expect(document.activeElement).not.toBe(main);

      await navigate('/grid');

      expect(document.activeElement).toBe(main);
    });

    it('leaves the focus alone when a dialog opens or closes, or the filters change', async () => {
      const { main, navigate } = await renderAttached();
      await navigate('/grid');
      main.blur();

      await navigate('/grid/dialog');
      expect(document.activeElement).not.toBe(main);
      await navigate('/grid;categories=c1');
      expect(document.activeElement).not.toBe(main);
    });
  });
});
