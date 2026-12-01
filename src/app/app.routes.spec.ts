import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, Routes, withRouterConfig } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { of, Subject } from 'rxjs';

import { routes } from './app.routes';
import { AuthService } from './core/services/auth.service';
import { PlanningApiService } from './core/services/planning-api.service';

describe('routes', () => {
  const get = vi.fn();
  const list = vi.fn();
  const updateEvent = vi.fn();

  beforeEach(() => list.mockReturnValue(of([])));
  afterEach(() => vi.resetAllMocks());

  async function navigate(url: string, signedIn: boolean, permissions = ['realm:planning']) {
    TestBed.configureTestingModule({
      imports: [
        TranslocoTestingModule.forRoot({
          langs: { fr: {} },
          translocoConfig: { availableLangs: ['fr'], defaultLang: 'fr' },
        }),
      ],
      providers: [
        provideRouter(routes, withRouterConfig({ paramsInheritanceStrategy: 'always' })),
        {
          provide: AuthService,
          useValue: {
            checkSession: () => of(signedIn),
            currentUser: () => (signedIn ? { name: 'Alice', permissions } : null),
            loginUrl: '',
            registerUrl: '',
            sessionInterrupted: () => false,
          },
        },
        {
          provide: PlanningApiService,
          useValue: {
            list,
            updateEvent,
            get: get.mockReturnValue(
              of({
                id: 'p1',
                name: 'Planning',
                firstDay: 1,
                dayCount: 5,
                startMinute: 480,
                endMinute: 1080,
                categories: [{ id: 'c1', name: 'École', color: 1, position: 0 }],
                events: [
                  { id: 'e1', days: [1], startMinute: 480, endMinute: 540, title: 'Judo' },
                  { id: 'e2', days: [1, 3], startMinute: 600, endMinute: 660, title: 'Piano' },
                ],
              }),
            ),
          },
        },
      ],
    });
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url);
    return { harness, url: TestBed.inject(Router).url };
  }

  it('shows the planning list to a signed-in user', async () => {
    const { harness, url } = await navigate('/', true);
    expect(url).toBe('/');
    expect(
      harness.routeNativeElement?.querySelector('app-private-layout app-planning-list'),
    ).toBeTruthy();
  });

  it('shows the progress bar while the plannings load', async () => {
    const plannings = new Subject<[]>();
    list.mockReturnValue(plannings);
    const { harness } = await navigate('/', true);
    const progress = () => harness.routeNativeElement?.querySelector('[role="progressbar"]');
    expect(progress()).toBeTruthy();

    plannings.next([]);
    await harness.fixture.whenStable();
    expect(progress()).toBeFalsy();
  });

  it.each(['/new', '/p1/edit', '/p1/duplicate?events=true'])(
    'opens the planning form over the list on %s',
    async (path) => {
      const { harness, url } = await navigate(path, true);
      expect(url).toBe(path);
      expect(
        harness.routeNativeElement?.querySelector('app-planning-list app-routed-dialog'),
      ).toBeTruthy();
    },
  );

  it('shows the planning grid', async () => {
    const { harness, url } = await navigate('/plannings/p1', true);
    expect(url).toBe('/plannings/p1');
    expect(harness.routeNativeElement?.querySelector('app-planning-grid')).toBeTruthy();
    expect(get).toHaveBeenCalledWith('p1');
  });

  it('links the grid actions to the planning of the URL', async () => {
    const { harness } = await navigate('/plannings/p1', true);

    harness
      .routeNativeElement!.querySelector<HTMLButtonElement>('.btn-menu[aria-haspopup]')!
      .click();
    await harness.fixture.whenStable();

    // The menu is rendered in the CDK overlay
    expect(
      [...document.querySelectorAll('.menu a.menu__item')].map((item) => item.getAttribute('href')),
    ).toEqual(['/plannings/p1/events/new', '/plannings/p1/edit']);
  });

  it('links each block of the grid to its detail, with its day for a series', async () => {
    const { harness } = await navigate('/plannings/p1', true);

    const links = harness.routeNativeElement!.querySelectorAll('.grid__link');
    expect([...links].map((link) => link.getAttribute('href'))).toEqual([
      '/plannings/p1/events/e1',
      '/plannings/p1/events/e2?day=1',
      '/plannings/p1/events/e2?day=3',
    ]);
  });

  it('links the detail of a series block to the series and to its day', async () => {
    const { harness } = await navigate('/plannings/p1/events/e2?day=3', true);
    const detail = await vi.waitFor(() => {
      const element = document.querySelector('app-event-detail');
      expect(element?.querySelector('h2')?.textContent).toContain('Piano');
      return element!;
    });

    detail.querySelector<HTMLButtonElement>('.btn-menu')!.click();
    await harness.fixture.whenStable();

    expect(
      [...document.querySelectorAll('.menu .menu__item[href]')].map((item) =>
        item.getAttribute('href'),
      ),
    ).toEqual([
      '/plannings/p1/events/e2/edit',
      '/plannings/p1/events/e2/edit?day=3',
      '/plannings/p1/events/new?from=e2',
    ]);
  });

  describe('grid filters, in the matrix params', () => {
    const filtered = '/plannings/p1;categories=none';
    const overlayHrefs = () =>
      [...document.querySelectorAll('.menu .menu__item[href]')].map((item) =>
        item.getAttribute('href'),
      );

    it('does not reload the planning when they change', async () => {
      await navigate('/plannings/p1', true);

      await TestBed.inject(Router).navigateByUrl(filtered);

      expect(TestBed.inject(Router).url).toBe(filtered);
      expect(get).toHaveBeenCalledTimes(1);
    });

    it('are kept by the block links and the grid actions', async () => {
      const { harness } = await navigate(filtered, true);

      expect(harness.routeNativeElement?.querySelector('.grid__link')?.getAttribute('href')).toBe(
        `${filtered}/events/e1`,
      );
      harness
        .routeNativeElement!.querySelector<HTMLButtonElement>('.btn-menu[aria-haspopup]')!
        .click();
      await harness.fixture.whenStable();
      expect(overlayHrefs()).toEqual([`${filtered}/events/new`, `${filtered}/edit`]);
    });

    it('are kept by the event detail actions and when it closes', async () => {
      const { harness } = await navigate(`${filtered}/events/e1`, true);
      // The dialog opens once its component is loaded; its elements exist before their bindings,
      // and a click on the menu button before them opens nothing
      const detail = await vi.waitFor(() => {
        const element = document.querySelector('app-event-detail');
        expect(element?.querySelector('h2')?.textContent).toContain('Judo');
        return element!;
      });

      detail.querySelector<HTMLButtonElement>('.btn-menu')!.click();
      await harness.fixture.whenStable();
      expect(overlayHrefs()).toEqual([
        `${filtered}/events/e1/edit`,
        `${filtered}/events/new?from=e1`,
      ]);

      detail.querySelector<HTMLButtonElement>('.dialog__close')!.click();
      await vi.waitFor(() => expect(TestBed.inject(Router).url).toBe(filtered));
    });

    it('get the category of an event saved out of them, and close its form', async () => {
      updateEvent.mockReturnValue(of({}));
      await navigate('/plannings/p1;categories=c1/events/e1/edit', true);
      const form = await vi.waitFor(() => {
        const element = document.querySelector<HTMLFormElement>('app-event-form form');
        expect(element?.querySelector<HTMLInputElement>('#event-title')?.value).toBe('Judo');
        return element!;
      });

      form.dispatchEvent(new Event('submit'));

      await vi.waitFor(() =>
        expect(TestBed.inject(Router).url).toBe('/plannings/p1;categories=c1,none'),
      );
      await vi.waitFor(() => expect(document.querySelector('app-event-form')).toBeNull());
    });
  });

  it('puts the event detail in a panel from the bottom on mobile, the forms full screen', () => {
    const dialogs = (list: Routes, parent = ''): [string, string][] =>
      list.flatMap((route) => {
        const path = [parent, route.path].filter(Boolean).join('/');
        const own: [string, string][] = route.data?.['dialog']
          ? [[path, route.data['config'].panelClass]]
          : [];
        return [...own, ...dialogs(route.children ?? [], path)];
      });

    expect(dialogs(routes)).toEqual([
      ['new', 'dialog-pane--fullscreen'],
      [':id/edit', 'dialog-pane--fullscreen'],
      [':id/duplicate', 'dialog-pane--fullscreen'],
      ['plannings/:id/edit', 'dialog-pane--fullscreen'],
      ['plannings/:id/events/new', 'dialog-pane--fullscreen'],
      ['plannings/:id/events/:eventId', 'dialog-pane--sheet'],
      ['plannings/:id/events/:eventId/edit', 'dialog-pane--fullscreen'],
    ]);
  });

  it('opens the planning form over the grid, for the planning of the URL', async () => {
    const { harness, url } = await navigate('/plannings/p1/edit', true);
    expect(url).toBe('/plannings/p1/edit');
    expect(
      harness.routeNativeElement?.querySelector('app-planning-grid app-routed-dialog'),
    ).toBeTruthy();
    // The child route reads the :id of its parent
    expect(get.mock.calls).toEqual([['p1'], ['p1']]);
  });

  it.each([
    '/plannings/p1/events/new?day=1&start=480',
    '/plannings/p1/events/e1',
    '/plannings/p1/events/e1/edit',
  ])('opens the event dialog over the grid on %s', async (path) => {
    const { harness, url } = await navigate(path, true);
    expect(url).toBe(path);
    expect(
      harness.routeNativeElement?.querySelector('app-planning-grid app-routed-dialog'),
    ).toBeTruthy();
  });

  it('sends a signed-out user to the welcome page', async () => {
    const { harness, url } = await navigate('/', false);
    expect(url).toBe('/welcome');
    expect(harness.routeNativeElement?.querySelector('app-public-layout app-welcome')).toBeTruthy();
  });

  it('sends a signed-in user away from the welcome page', async () => {
    const { url } = await navigate('/welcome', true);
    expect(url).toBe('/');
  });

  it('sends a user without realm:planning to the access denied page, header included', async () => {
    const { harness, url } = await navigate('/plannings/p1', true, ['realm:profile']);
    expect(url).toBe('/access-denied');
    expect(
      harness.routeNativeElement?.querySelector('app-private-layout app-access-denied'),
    ).toBeTruthy();
    expect(get).not.toHaveBeenCalled();
  });

  it('sends a signed-out user from the access denied page to the welcome page', async () => {
    const { url } = await navigate('/access-denied', false);
    expect(url).toBe('/welcome');
  });

  it('redirects unknown URLs to the app root', async () => {
    const { url } = await navigate('/unknown', true);
    expect(url).toBe('/');
  });
});
