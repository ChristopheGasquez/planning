import { TestBed } from '@angular/core/testing';
import { Component, signal } from '@angular/core';
import { provideRouter, Router } from '@angular/router';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { Subject, throwError } from 'rxjs';

@Component({ template: '' })
class Page {}

import { MeResponse } from '../../core/models/me.model';
import { AuthService } from '../../core/services/auth.service';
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
              },
              common: { skipToContent: 'Aller au contenu' },
              theme: { label: 'Thème', system: 'Automatique', kids: 'Enfant', pop: 'Pop' },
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
      return {
        menu,
        themeItems: [...menu.querySelectorAll<HTMLButtonElement>('[role="menuitemradio"]')],
        profileLink: menu.querySelector<HTMLAnchorElement>('a.menu__item')!,
        logoutItem: menu.querySelector<HTMLButtonElement>('.menu__items > button.menu__item')!,
      };
    }

    return { fixture, element, avatar, openMenu };
  }

  beforeEach(() => {
    gate = new Promise((resolve) => (release = resolve));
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

  it('links to the admin profile', async () => {
    const { openMenu } = await render();

    const { profileLink } = await openMenu();

    expect(profileLink.textContent).toContain('Mon profil');
    expect(profileLink.getAttribute('href')).toBe('https://admin.test/me');
  });

  it('lists every theme and checks the current one', async () => {
    localStorage.setItem('theme', 'kids');
    const { openMenu } = await render();

    const { themeItems } = await openMenu();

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

  it('switches the theme from the menu', async () => {
    const { fixture, openMenu } = await render();

    const { themeItems } = await openMenu();
    themeItems[2].click();
    await fixture.whenStable();

    expect(TestBed.inject(ThemeService).theme()).toBe('elegant-dark');
    expect(document.documentElement.getAttribute('data-theme')).toBe('elegant-dark');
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
