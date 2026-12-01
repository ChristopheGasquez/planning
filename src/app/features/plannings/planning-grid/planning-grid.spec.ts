import { CdkDrag } from '@angular/cdk/drag-drop';
import { BreakpointObserver } from '@angular/cdk/layout';
import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import {
  ActivatedRoute,
  convertToParamMap,
  ParamMap,
  provideRouter,
  Router,
} from '@angular/router';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { BehaviorSubject, of, Subject, throwError } from 'rxjs';

import { DetachResponse, Planning, PlanningEvent } from '../../../core/models/planning.model';
import { PlanningApiService } from '../../../core/services/planning-api.service';
import { ToastService } from '../../../core/services/toast.service';
import { PlanningGrid } from './planning-grid';

const h = (hours: number, minutes = 0) => hours * 60 + minutes;

const screens = {
  mobile: { '(width < 600px)': true, '(width < 1024px)': true },
  tablet: { '(width < 600px)': false, '(width < 1024px)': true },
  desktop: { '(width < 600px)': false, '(width < 1024px)': false },
};

function event(id: string, day: number, start: number, end: number, extra = {}): PlanningEvent {
  return {
    id,
    days: [day],
    startMinute: start,
    endMinute: end,
    title: id,
    categoryId: null,
    location: null,
    description: null,
    createdAt: '',
    updatedAt: '',
    ...extra,
  };
}

// Friday to Monday, 8 h – 18 h
const planning: Planning = {
  id: 'p1',
  name: 'Planning Lucas',
  firstDay: 5,
  dayCount: 4,
  startMinute: h(8),
  endMinute: h(18),
  createdAt: '',
  updatedAt: '',
  categories: [{ id: 'c1', name: 'École', color: 3, position: 0 }],
  events: [
    event('École', 5, h(8, 30), h(16, 30), {
      categoryId: 'c1',
      description: 'Classe de CE2',
      location: 'École Jules Ferry',
    }),
    event('Judo', 5, h(15, 45), h(17), { categoryId: 'gone' }),
    event('Piscine', 1, h(10, 7), h(10, 52)),
  ],
};

function draggedData(fixture: ComponentFixture<PlanningGrid>, item: HTMLElement): unknown {
  return fixture.debugElement
    .queryAll(By.directive(CdkDrag))
    .find((node) => node.nativeElement === item)!
    .injector.get(CdkDrag).data;
}

describe('PlanningGrid', () => {
  const get = vi.fn();
  const updateEvent = vi.fn();
  const detachEvent = vi.fn();
  // Not in jsdom: the grid scrolls to the first day shown on each render
  const scrollTo = vi.fn();
  HTMLElement.prototype.scrollTo = scrollTo;
  // Not in jsdom either: the grid measures the height of its hours
  let resize: (height: number) => void;
  globalThis.ResizeObserver = class {
    constructor(callback: ResizeObserverCallback) {
      resize = (height) =>
        callback([{ contentRect: { height } } as ResizeObserverEntry], this as ResizeObserver);
    }
    observe = vi.fn();
    unobserve = vi.fn();
    disconnect = vi.fn();
  };
  let data: BehaviorSubject<{ planning: Planning }>;
  let params: BehaviorSubject<ParamMap>;

  async function render(
    value = planning,
    matrix: Record<string, string> = {},
    screen: keyof typeof screens = 'desktop',
  ) {
    data = new BehaviorSubject({ planning: value });
    params = new BehaviorSubject(convertToParamMap({ id: value.id, ...matrix }));
    await TestBed.configureTestingModule({
      imports: [
        PlanningGrid,
        TranslocoTestingModule.forRoot({
          langs: {
            fr: {
              days: { 1: 'Lundi', 5: 'Vendredi', 6: 'Samedi', 7: 'Dimanche' },
              daysInText: { 5: 'vendredi' },
              daysShort: { 1: 'L', 5: 'V', 6: 'S', 7: 'D' },
              grid: {
                back: 'Mes plannings',
                edit: 'Modifier le planning',
                undefined: 'Non définie',
                actions: 'Actions du planning {{ name }}',
                newEvent: 'Nouvel événement',
                print: 'Imprimer',
                legend: 'Légende',
                filter: 'Filtrer',
                filterTitle: 'Afficher les catégories',
                activeFilters: 'Filtres actifs :',
                removeFilter: 'Retirer le filtre {{ name }}',
                days: 'Jours',
              },
            },
          },
          translocoConfig: { availableLangs: ['fr'], defaultLang: 'fr' },
          preloadLangs: true,
        }),
      ],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { data, paramMap: params } },
        { provide: PlanningApiService, useValue: { get, updateEvent, detachEvent } },
        {
          provide: BreakpointObserver,
          useValue: { observe: () => of({ matches: true, breakpoints: screens[screen] }) },
        },
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(PlanningGrid);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    const text = (node: Element | null) => node?.textContent?.replace(/\s+/g, ' ').trim();
    const block = (title: string) =>
      [...element.querySelectorAll<HTMLElement>('.grid__event')].find(
        (item) => text(item.querySelector('.grid__title')) === title,
      )!;
    return { fixture, element, text, block };
  }

  beforeEach(() => vi.setSystemTime(new Date('2026-11-27T10:00:00'))); // a Friday

  afterEach(() => {
    vi.useRealTimers();
    vi.resetAllMocks();
  });

  it('shows the planning name and its days and hours', async () => {
    const { element, text } = await render();

    expect(text(element.querySelector('h1'))).toBe('Planning Lucas');
    expect(text(element.querySelector('.cdk-visually-hidden'))).toBe(
      'Vendredi – Lundi · 8 h – 18 h',
    );
    expect(element.querySelector('a[href="/"]')).not.toBeNull();
  });

  it('links back to the list, named by its text', async () => {
    const { element, text } = await render();
    const back = element.querySelector('.planning-grid__back')!;

    expect(back.getAttribute('href')).toBe('/');
    // Hidden on mobile, still the link name
    expect(text(back)).toBe('Mes plannings');
    expect(back.hasAttribute('aria-label')).toBe(false);
  });

  it('lists the days in the planning order, past Sunday', async () => {
    const { element, text } = await render();

    expect([...element.querySelectorAll('.grid__day')].map(text)).toEqual([
      'Vendredi',
      'Samedi',
      'Dimanche',
      'Lundi',
    ]);
  });

  it('puts each day in its own grid column, after the hours', async () => {
    const { element } = await render();

    const columns = (selector: string) =>
      [...element.querySelectorAll<HTMLElement>(selector)].map((item) => item.style.gridColumn);
    expect(columns('.grid__day')).toEqual(['2', '3', '4', '5']);
    expect(columns('.grid__column')).toEqual(['2', '3', '4', '5']);
  });

  it('marks the whole hours, for a range starting on a half hour', async () => {
    const { element, text } = await render({
      ...planning,
      startMinute: h(8, 30),
      endMinute: h(10, 30),
    });

    const labels = [...element.querySelectorAll<HTMLElement>('.grid__hours span')];
    expect(labels.map(text)).toEqual(['9 h', '10 h']);
    expect(labels.map((label) => label.style.top)).toEqual(['25%', '75%']);
  });

  it('places a block at the minute', async () => {
    const { block } = await render();

    const piscine = block('Piscine');
    // 10 h 07 – 10 h 52 in 8 h – 18 h
    expect(parseFloat(piscine.style.top)).toBeCloseTo(21.17, 2);
    expect(parseFloat(piscine.style.height)).toBeCloseTo(7.5, 2);
    expect(piscine.closest('.grid__column')?.getAttribute('aria-label')).toBe('Lundi');
  });

  it('draws a block of a series in each of its days', async () => {
    const { element, text } = await render({
      ...planning,
      events: [event('Natation', 5, h(9), h(10), { days: [1, 5] })],
    });

    const columns = [...element.querySelectorAll('.grid__event')].map((item) => [
      item.closest('.grid__column')?.getAttribute('aria-label'),
      text(item.querySelector('.grid__title')),
    ]);
    expect(columns).toEqual([
      ['Vendredi', 'Natation'],
      ['Lundi', 'Natation'],
    ]);
  });

  it('puts overlapping blocks side by side', async () => {
    const { block } = await render();

    const columns = (title: string) => [
      block(title).style.getPropertyValue('--column'),
      block(title).style.getPropertyValue('--columns'),
    ];
    expect(columns('École')).toEqual(['0', '2']);
    expect(columns('Judo')).toEqual(['1', '2']);
    expect(columns('Piscine')).toEqual(['0', '1']);
  });

  describe('short events', () => {
    // 9 h – 9 h 15, then 9 h 15 – 10 h, and a short one at the end of the 8 h – 18 h range
    async function renderAt(height: number) {
      const rendered = await render({
        ...planning,
        events: [
          event('Goûter', 5, h(9), h(9, 15)),
          event('Sieste', 5, h(9, 15), h(10)),
          event('Bain', 1, h(17, 45), h(18)),
        ],
      });
      resize(height);
      await rendered.fixture.whenStable();
      return rendered;
    }

    it('keeps the blocks at scale when a title line fits', async () => {
      // 100 px an hour: 15 minutes take 25 px
      const { block } = await renderAt(1000);

      expect(block('Goûter').style.getPropertyValue('--columns')).toBe('1');
      expect(block('Sieste').style.getPropertyValue('--columns')).toBe('1');
      expect(parseFloat(block('Bain').style.top)).toBeCloseTo(97.5, 2);
    });

    it('puts the next event beside a block drawn taller', async () => {
      // 40 px an hour: 15 minutes take 10 px, the block is drawn 22 px (33 minutes)
      const { block } = await renderAt(400);

      expect(block('Goûter').style.getPropertyValue('--column')).toBe('0');
      expect(block('Sieste').style.getPropertyValue('--column')).toBe('1');
      expect(block('Sieste').style.getPropertyValue('--columns')).toBe('2');
    });

    it('moves a block drawn taller up at the end of the range', async () => {
      const { block } = await renderAt(400);

      // Drawn from 17 h 27
      expect(parseFloat(block('Bain').style.top)).toBeCloseTo(94.5, 2);
    });
  });

  it('shows the title, description, location, then the times and category', async () => {
    const { block, text } = await render();

    const school = block('École');
    expect([...school.querySelectorAll('.grid__link > span')].map(text)).toEqual([
      'École',
      'Classe de CE2',
      'École Jules Ferry',
      '8 h 30 – 16 h 30 École',
    ]);
    // Times on the left, category on the right of the last line
    expect(text(school.querySelector('.grid__times'))).toBe('8 h 30 – 16 h 30');
    expect(text(school.querySelector('.grid__category'))).toBe('École');
    expect(school.classList).toContain('cat');
    expect(school.style.getPropertyValue('--pla-cat')).toBe('var(--pla-color-cat-3)');
    // Text color of the tint, when the theme sets one
    expect(school.style.getPropertyValue('--pla-cat-text')).toBe('var(--pla-color-cat-3-on)');
  });

  it('shows "Non définie" without a category or with an unknown one', async () => {
    const { block, text } = await render();

    for (const title of ['Piscine', 'Judo']) {
      expect(block(title).classList).toContain('nd');
      expect(block(title).style.getPropertyValue('--pla-cat-text')).toBe('');
      expect(text(block(title).querySelector('.grid__category'))).toBe('Non définie');
    }
  });

  it('highlights the current day', async () => {
    const { element } = await render();

    expect(element.querySelector('.grid__day--today')?.textContent).toContain('Vendredi');
    // No background on the current day column
    expect(element.querySelector('.grid__column[class*="today"]')).toBeNull();
  });

  it('follows the planning of the route', async () => {
    const { fixture, element, text } = await render();

    data.next({ planning: { ...planning, name: 'Planning Emma' } });
    await fixture.whenStable();

    expect(text(element.querySelector('h1'))).toBe('Planning Emma');
  });

  it('reloads the planning when a dialog closes', async () => {
    const { fixture, element, text } = await render();
    get.mockReturnValue(of({ ...planning, name: 'Planning renommé', events: [] }));

    fixture.componentInstance['refresh']();
    await fixture.whenStable();

    expect(get).toHaveBeenCalledWith('p1');
    expect(text(element.querySelector('h1'))).toBe('Planning renommé');
    expect(element.querySelectorAll('.grid__event')).toHaveLength(0);
  });

  it('keeps the grid with a toast when the reload fails', async () => {
    const { fixture, element, text } = await render();
    get.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 500 })));

    fixture.componentInstance['refresh']();
    await fixture.whenStable();

    expect(text(element.querySelector('h1'))).toBe('Planning Lucas');
    expect(TestBed.inject(ToastService).toasts()).toHaveLength(1);
  });

  it('offers the planning actions in a menu', async () => {
    const { fixture, element, text } = await render();
    const trigger = element.querySelector<HTMLButtonElement>('.btn-menu[aria-haspopup]')!;
    expect(trigger.getAttribute('aria-label')).toBe('Actions du planning Planning Lucas');

    trigger.click();
    await fixture.whenStable();

    // The menu is rendered in the CDK overlay
    const items = [...document.querySelectorAll<HTMLAnchorElement>('.menu .menu__item')];
    expect(items.map(text)).toEqual(['Nouvel événement', 'Modifier le planning', 'Imprimer']);
  });

  describe('print', () => {
    it('prints from the actions menu', async () => {
      const print = vi.fn();
      window.print = print;
      const { fixture, element, text } = await render();

      element.querySelector<HTMLButtonElement>('.btn-menu[aria-haspopup]')!.click();
      await fixture.whenStable();
      [...document.querySelectorAll<HTMLButtonElement>('.menu .menu__item')]
        .find((item) => text(item) === 'Imprimer')!
        .click();

      expect(print).toHaveBeenCalled();
    });

    it('lists the categories of the shown events in the legend, then Non définie', async () => {
      const { element, text } = await render();

      const legend = element.querySelector('.planning-grid__legend')!;
      expect(legend.getAttribute('aria-label')).toBe('Légende');
      expect([...legend.querySelectorAll('li')].map(text)).toEqual(['École', 'Non définie']);
    });

    it('leaves the filtered out categories out of the legend', async () => {
      const { element, text } = await render(planning, { categories: 'c1' });

      expect([...element.querySelectorAll('.planning-grid__legend li')].map(text)).toEqual([
        'École',
      ]);
    });

    it('prints the hours at 88 px at least, never smaller than on screen', async () => {
      // 8 h – 18 h: 10 hours
      const { fixture, element } = await render();
      const frame = element.querySelector<HTMLElement>('.planning-grid__frame')!;

      resize(400);
      await fixture.whenStable();
      expect(frame.style.getPropertyValue('--grid-print-hour')).toBe('88px');

      resize(1500);
      await fixture.whenStable();
      expect(frame.style.getPropertyValue('--grid-print-hour')).toBe('150px');
    });
  });

  describe('click on an empty part of a day', () => {
    function click(target: Element, offsetY: number, currentTarget = target) {
      // jsdom has no layout: a 500 px high column
      Object.defineProperty(currentTarget, 'clientHeight', { value: 500, configurable: true });
      const event = new MouseEvent('click', { bubbles: true });
      Object.defineProperty(event, 'offsetY', { value: offsetY });
      target.dispatchEvent(event);
    }

    it('opens the creation on the clicked day and snapped time', async () => {
      const { element } = await render();
      const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
      const monday = element.querySelectorAll('.grid__column')[3];

      // 8 h + 0.27 × 10 h = 10 h 42 → 10 h 30
      click(monday, 135);

      expect(navigate).toHaveBeenCalledWith(['events', 'new'], {
        relativeTo: TestBed.inject(ActivatedRoute),
        queryParams: { day: 1, start: 10 * 60 + 30 },
      });
    });

    it('does nothing on a block', async () => {
      const { block } = await render();
      const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

      click(block('Piscine'), 10, block('Piscine').closest('.grid__column')!);

      expect(navigate).not.toHaveBeenCalled();
    });
  });

  describe('long press', () => {
    // jsdom has no PointerEvent
    function press(target: Element, pointerType: string) {
      const down = new MouseEvent('pointerdown', { bubbles: true });
      Object.defineProperty(down, 'pointerType', { value: pointerType });
      target.dispatchEvent(down);
      const menu = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
      target.dispatchEvent(menu);
      return menu;
    }

    // Fake timers once rendered: whenStable() waits on the real ones, detectChanges() does not
    function pointer(target: Element, type: string, pointerType: string) {
      const event = new MouseEvent(type, { bubbles: true });
      Object.defineProperty(event, 'pointerType', { value: pointerType });
      target.dispatchEvent(event);
    }

    it('lifts the block once the touch delay is over, before it moves (spec 6.3)', async () => {
      const { fixture, block } = await render();
      vi.useFakeTimers();

      pointer(block('Piscine'), 'pointerdown', 'touch');
      vi.advanceTimersByTime(399);
      fixture.detectChanges();
      expect(block('Piscine').classList).not.toContain('grid__event--ready');

      vi.advanceTimersByTime(1);
      fixture.detectChanges();
      expect(block('Piscine').classList).toContain('grid__event--ready');

      pointer(block('Piscine'), 'pointerup', 'touch');
      fixture.detectChanges();
      expect(block('Piscine').classList).not.toContain('grid__event--ready');
    });

    it('does not lift the block on a short tap, a scroll or the mouse', async () => {
      const { fixture, block } = await render();
      vi.useFakeTimers();

      pointer(block('Piscine'), 'pointerdown', 'touch');
      pointer(block('Piscine'), 'pointerup', 'touch');
      pointer(block('Judo'), 'pointerdown', 'touch');
      // The browser takes the touch over to scroll
      pointer(block('Judo'), 'pointercancel', 'touch');
      pointer(block('École'), 'pointerdown', 'mouse');
      vi.advanceTimersByTime(400);
      fixture.detectChanges();

      expect(document.querySelector('.grid__event--ready')).toBeNull();
    });

    it('opens no context menu on touch: the long press starts a drag', async () => {
      const { block } = await render();

      expect(press(block('Piscine'), 'touch').defaultPrevented).toBe(true);
      expect(press(block('Piscine').closest('.grid__column')!, 'touch').defaultPrevented).toBe(
        true,
      );
    });

    it('keeps the context menu of the mouse', async () => {
      const { block } = await render();

      expect(press(block('Piscine'), 'touch').defaultPrevented).toBe(true);
      expect(press(block('Piscine'), 'mouse').defaultPrevented).toBe(false);
    });
  });

  describe('drag and drop', () => {
    // jsdom has no layout: 100 px wide days, 600 px for 8 h – 18 h (1 px per minute)
    async function drag(title: string, x: number, y: number, value = planning) {
      const rendered = await render(value);
      const { fixture, block } = rendered;
      const item = block(title);
      const column = item.closest<HTMLElement>('.grid__column')!;
      vi.spyOn(column, 'getBoundingClientRect').mockReturnValue({ width: 100 } as DOMRect);
      Object.defineProperty(column, 'clientHeight', { value: 600, configurable: true });
      // The data the template gives to the CDK drag of the block
      const dragged = draggedData(fixture, item);
      const ref = { data: { data: dragged }, getRootElement: () => item };
      const rect = { left: 300, top: 200 } as DOMRect;
      // The pointer picked the block 10 px inside it
      const position = fixture.componentInstance['snap'](
        { x: 310 + x, y: 210 + y },
        ref as never,
        rect,
        { x: 10, y: 10 },
      );
      await fixture.whenStable();
      const reset = vi.fn();
      const drop = async () => {
        fixture.componentInstance['drop']({ source: { data: dragged, reset } } as never);
        await fixture.whenStable();
      };
      return { ...rendered, position, drop, reset };
    }

    it('snaps the block to the days and steps, with its new times', async () => {
      const { position, block, text } = await drag('Judo', 140, 20);

      // One day right, one 15-minute step down
      expect(position).toEqual({ x: 400, y: 215 });
      expect(text(block('Judo').querySelector('.grid__times'))).toBe('16 h – 17 h 15');
    });

    it('moves the event on drop and saves its day and times', async () => {
      updateEvent.mockReturnValue(of({}));
      const { drop, reset, block, text } = await drag('Judo', 140, 20);

      await drop();

      expect(reset).toHaveBeenCalled();
      expect(updateEvent).toHaveBeenCalledWith('p1', 'Judo', {
        days: [6],
        startMinute: h(16),
        endMinute: h(17, 15),
      });
      expect(block('Judo').closest('.grid__column')?.getAttribute('aria-label')).toBe('Samedi');
      expect(text(block('Judo').querySelector('.grid__times'))).toBe('16 h – 17 h 15');
    });

    it('saves nothing when dropped in place', async () => {
      const { drop } = await drag('Judo', 30, 5);

      await drop();

      expect(updateEvent).not.toHaveBeenCalled();
    });

    describe('a block of a series (spec 6.3)', () => {
      // Friday and Monday
      const swim = event('Natation', 5, h(9), h(10), { days: [1, 5] });
      const series = { ...planning, events: [swim] };
      const columns = (element: HTMLElement) =>
        [...element.querySelectorAll('.grid__event')].map((item) =>
          item.closest('.grid__column')?.getAttribute('aria-label'),
        );

      it('detaches the block, drawn at once, then saved', async () => {
        const saved = new Subject<DetachResponse>();
        detachEvent.mockReturnValue(saved);
        const { drop, element, fixture } = await drag('Natation', 140, 20, series);

        await drop();

        expect(detachEvent).toHaveBeenCalledWith('p1', 'Natation', {
          day: 5,
          event: {
            title: 'Natation',
            categoryId: null,
            location: null,
            description: null,
            days: [6],
            startMinute: h(9, 15),
            endMinute: h(10, 15),
          },
        });
        expect(updateEvent).not.toHaveBeenCalled();
        expect(columns(element)).toEqual(['Samedi', 'Lundi']);

        saved.next({
          series: { ...swim, days: [1] },
          event: { ...swim, id: 'e9', days: [6], startMinute: h(9, 15), endMinute: h(10, 15) },
        });
        await fixture.whenStable();

        expect(columns(element)).toEqual(['Samedi', 'Lundi']);
        expect(fixture.componentInstance['planning']().events.map((item) => item.id)).toEqual([
          'Natation',
          'e9',
        ]);
        expect(TestBed.inject(ToastService).toasts()).toMatchObject([
          { key: 'grid.detached', params: { title: 'Natation', day: 'vendredi' } },
        ]);
      });

      it('puts the series back with a toast when the detach fails', async () => {
        detachEvent.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 500 })));
        get.mockReturnValue(of(series));
        const { drop, element } = await drag('Natation', 140, 20, series);

        await drop();

        expect(get).toHaveBeenCalledWith('p1');
        expect(TestBed.inject(ToastService).toasts()).toHaveLength(1);
        expect(columns(element)).toEqual(['Vendredi', 'Lundi']);
      });

      it('does nothing when dropped in place', async () => {
        const { drop } = await drag('Natation', 0, 0, series);

        await drop();

        expect(detachEvent).not.toHaveBeenCalled();
      });
    });

    it('puts the event back with a toast when the save fails', async () => {
      updateEvent.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 500 })));
      get.mockReturnValue(of(planning));
      const { drop, block } = await drag('Judo', 140, 20);

      await drop();

      expect(get).toHaveBeenCalledWith('p1');
      expect(TestBed.inject(ToastService).toasts()).toHaveLength(1);
      expect(block('Judo').closest('.grid__column')?.getAttribute('aria-label')).toBe('Vendredi');
    });

    it('does not open the detail on the click that ends a drag', async () => {
      const { drop, block } = await drag('Judo', 30, 5);
      const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
      const click = () => {
        const event = new MouseEvent('click', { bubbles: true, cancelable: true });
        block('Judo').querySelector('a')!.dispatchEvent(event);
        return event;
      };

      await drop();
      expect(click().defaultPrevented).toBe(true);
      expect(navigate).not.toHaveBeenCalled();

      // A later click opens it
      await new Promise((resolve) => setTimeout(resolve));
      click();
      expect(navigate).toHaveBeenCalled();
    });
  });

  describe('scroll at the edges while dragging', () => {
    // jsdom has no layout: the frame shows 64 – 380 px across (edges from 332.6 px), the main
    // 0 – 460 px down (edges from 391 px); 100 px wide days, 1 px per minute
    async function edgeDrag(title: string, reducedMotion = false) {
      const rendered = await render();
      const { fixture, element, block } = rendered;
      vi.useFakeTimers();
      window.matchMedia = vi.fn().mockReturnValue({ matches: reducedMotion });
      const scroller = element.parentElement!;
      scroller.style.overflowY = 'auto';
      const frame = element.querySelector<HTMLElement>('.planning-grid__frame')!;
      const rect = (target: Element, value: Partial<DOMRect>) =>
        vi.spyOn(target, 'getBoundingClientRect').mockReturnValue(value as DOMRect);
      rect(frame, { left: 0, right: 380 });
      rect(element.querySelector('.grid__hours')!, { right: 64, height: 600 });
      rect(scroller, { top: 0, bottom: 460 });
      rect(element.querySelector('.grid__day')!, { width: 100 });
      const item = block(title);
      const column = item.closest<HTMLElement>('.grid__column')!;
      rect(column, { width: 100 });
      Object.defineProperty(column, 'clientHeight', { value: 600, configurable: true });
      frame.scrollBy = vi.fn();
      scroller.scrollBy = vi.fn();

      const component = fixture.componentInstance;
      const dragged = draggedData(fixture, item);
      const ref = { data: { data: dragged }, getRootElement: () => item };
      component['startDrag']();
      // The pointer picked the block 10 px inside it, at 310 x 210
      const move = (x: number, y: number) => {
        component['snap']({ x, y }, ref as never, { left: 300, top: 200 } as DOMRect, {
          x: 10,
          y: 10,
        });
        fixture.detectChanges();
      };
      const scroll = (target: HTMLElement, property: 'scrollLeft' | 'scrollTop', value: number) => {
        Object.defineProperty(target, property, { value, configurable: true });
        target.dispatchEvent(new Event('scroll'));
        fixture.detectChanges();
      };
      const reset = vi.fn();
      const drop = () => {
        component['drop']({ source: { data: dragged, reset } } as never);
        fixture.detectChanges();
      };
      return { ...rendered, frame, scroller, item, move, scroll, drop };
    }

    it('shows the next day after a pause at the right edge, then the one after', async () => {
      const { frame, move } = await edgeDrag('Judo');

      move(340, 210);
      vi.advanceTimersByTime(399);
      expect(frame.scrollBy).not.toHaveBeenCalled();

      vi.advanceTimersByTime(1);
      expect(frame.scrollBy).toHaveBeenCalledWith({ left: 100, behavior: 'smooth' });
      vi.advanceTimersByTime(400);
      expect(frame.scrollBy).toHaveBeenCalledTimes(2);
    });

    it('shows the previous day at the left edge, without animation on reduced motion', async () => {
      const { frame, move } = await edgeDrag('Judo', true);

      move(80, 210);
      vi.advanceTimersByTime(400);

      expect(frame.scrollBy).toHaveBeenCalledWith({ left: -100, behavior: 'instant' });
    });

    it('stops when the block leaves the edge, and on drop', async () => {
      updateEvent.mockReturnValue(of({}));
      const { frame, move, drop } = await edgeDrag('Judo');

      move(340, 210);
      move(200, 210);
      vi.advanceTimersByTime(1000);
      expect(frame.scrollBy).not.toHaveBeenCalled();

      move(340, 210);
      drop();
      vi.advanceTimersByTime(1000);
      expect(frame.scrollBy).not.toHaveBeenCalled();
    });

    it('keeps the block under the pointer while the days scroll', async () => {
      updateEvent.mockReturnValue(of({}));
      const { frame, item, move, scroll, drop } = await edgeDrag('Judo');
      move(340, 210);

      // One day scrolled, the pointer still: the block lands on Saturday
      scroll(frame, 'scrollLeft', 100);
      expect(item.style.transform).toBe('translate3d(100px, 0px, 0)');

      drop();
      expect(updateEvent).toHaveBeenCalledWith('p1', 'Judo', {
        days: [6],
        startMinute: h(15, 45),
        endMinute: h(17),
      });
    });

    it('shows the next hour at the bottom edge, the block following', async () => {
      const { scroller, item, move, scroll, text } = await edgeDrag('Piscine');

      move(310, 440);
      vi.advanceTimersByTime(400);
      expect(scroller.scrollBy).toHaveBeenCalledWith({ top: 60, behavior: 'smooth' });

      // 230 px moved and 60 px scrolled: 19 steps of 15 minutes
      scroll(scroller, 'scrollTop', 60);
      expect(item.style.transform).toBe('translate3d(0px, 285px, 0)');
      expect(text(item.querySelector('.grid__times'))).toBe('14 h 52 – 15 h 37');
    });
  });

  describe('filters', () => {
    const titles = (element: HTMLElement, text: (node: Element | null) => string | undefined) =>
      [...element.querySelectorAll('.grid__title')].map(text);
    const tags = (element: HTMLElement, text: (node: Element | null) => string | undefined) =>
      [...element.querySelectorAll('.tag')].map(text);

    it('shows everything, without tags, when none is active', async () => {
      const { element, text } = await render();

      expect(titles(element, text)).toEqual(['École', 'Judo', 'Piscine']);
      expect(element.querySelector('.planning-grid__filters')).toBeNull();
    });

    it('shows only the categories of the URL, unknown keys left out', async () => {
      const { element, text } = await render(planning, { categories: 'c1,gone' });

      expect(titles(element, text)).toEqual(['École']);
      expect(tags(element, text)).toEqual(['École']);
    });

    it('treats an unknown category as "Non définie", and gives the room back', async () => {
      const { element, text, block } = await render(planning, { categories: 'none' });

      expect(titles(element, text)).toEqual(['Judo', 'Piscine']);
      expect(tags(element, text)).toEqual(['Non définie']);
      // Judo no longer shares Friday with École
      expect(block('Judo').style.getPropertyValue('--columns')).toBe('1');
    });

    it('follows the URL', async () => {
      const { fixture, element, text } = await render();

      params.next(convertToParamMap({ id: 'p1', categories: 'c1,none' }));
      await fixture.whenStable();

      expect(tags(element, text)).toEqual(['École', 'Non définie']);
    });

    describe('panel', () => {
      async function open(
        matrix: Record<string, string> = {},
        screen: keyof typeof screens = 'desktop',
      ) {
        const rendered = await render(planning, matrix, screen);
        const button = rendered.element.querySelector<HTMLButtonElement>(
          '[aria-controls="grid-filters"]',
        )!;
        button.click();
        await rendered.fixture.whenStable();
        const panel = document.querySelector<HTMLElement>('#grid-filters')!;
        const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
        const box = (name: string) =>
          [...panel.querySelectorAll('label')]
            .find((label) => rendered.text(label) === name)!
            .querySelector('input')!;
        return { ...rendered, button, panel, navigate, box };
      }

      it('opens next to its button on a desktop', async () => {
        const { panel } = await open();

        expect(panel.closest('.cdk-dialog-container')).toBeNull();
      });

      it('opens in a panel from the bottom on a mobile, open while filtering', async () => {
        const { fixture, panel, navigate, box } = await open({}, 'mobile');

        expect(panel.closest('.cdk-overlay-pane.dialog-pane--sheet')).not.toBeNull();
        expect(panel.closest('[role="dialog"]')?.getAttribute('aria-labelledby')).toBe(
          'grid-filters-title',
        );

        box('École').click();
        await fixture.whenStable();

        expect(navigate).toHaveBeenCalledWith(['.', { categories: 'c1' }], expect.anything());
        expect(document.querySelector('#grid-filters')).not.toBeNull();
      });

      it('closes the mobile panel on Escape, the focus back on its button', async () => {
        const { fixture, button, panel } = await open({}, 'mobile');

        // The CDK dialog reads the keyCode
        panel.dispatchEvent(
          new KeyboardEvent('keydown', { key: 'Escape', keyCode: 27, bubbles: true }),
        );
        await fixture.whenStable();

        expect(document.querySelector('#grid-filters')).toBeNull();
        await vi.waitFor(() => expect(document.activeElement).toBe(button));
      });

      it('lists the categories, then "Non définie", the active ones checked', async () => {
        const { button, panel, text, box } = await open({ categories: 'none' });

        expect(button.getAttribute('aria-expanded')).toBe('true');
        expect(text(panel.querySelector('#grid-filters-title'))).toBe('Afficher les catégories');
        expect([...panel.querySelectorAll('label')].map(text)).toEqual(['École', 'Non définie']);
        expect([box('École').checked, box('Non définie').checked]).toEqual([false, true]);
      });

      it('puts the checked categories in the URL, in the list order, without history entry', async () => {
        const { navigate, box } = await open({ categories: 'none' });

        box('École').click();

        expect(navigate).toHaveBeenCalledWith(['.', { categories: 'c1,none' }], {
          relativeTo: TestBed.inject(ActivatedRoute),
          replaceUrl: true,
        });
      });

      it('clears the URL when the last one is unchecked', async () => {
        const { navigate, box } = await open({ categories: 'none' });

        box('Non définie').click();

        expect(navigate).toHaveBeenCalledWith(['.', {}], expect.anything());
      });

      it('closes on Escape, the focus back on its button', async () => {
        const { fixture, button, panel } = await open();

        panel.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        await fixture.whenStable();

        expect(document.querySelector('#grid-filters')).toBeNull();
        expect(button.getAttribute('aria-expanded')).toBe('false');
        expect(document.activeElement).toBe(button);
      });
    });

    it('removes a filter with the cross of its tag, the focus back on the filter button', async () => {
      const { fixture, element } = await render(planning, { categories: 'c1,none' });
      const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
      const remove = element.querySelector<HTMLButtonElement>(
        '[aria-label="Retirer le filtre Non définie"]',
      )!;

      remove.click();
      // The URL change removes the tag
      params.next(convertToParamMap({ id: 'p1', categories: 'c1' }));
      await fixture.whenStable();

      expect(navigate).toHaveBeenCalledWith(['.', { categories: 'c1' }], expect.anything());
      expect(document.activeElement).toBe(element.querySelector('[aria-controls="grid-filters"]'));
    });
  });

  describe('day views', () => {
    const columnWidth = 300;
    const frame = (element: HTMLElement) =>
      element.querySelector<HTMLElement>('.planning-grid__frame')!;
    const tabs = (element: HTMLElement) => [
      ...element.querySelectorAll<HTMLButtonElement>('.planning-grid__tab'),
    ];
    const current = (element: HTMLElement) =>
      tabs(element)
        .filter((tab) => tab.hasAttribute('aria-current'))
        .map((tab) => tab.getAttribute('aria-label'));

    beforeEach(() => {
      vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
        width: columnWidth,
      } as DOMRect);
      vi.setSystemTime(new Date('2026-11-29T10:00:00')); // a Sunday, third day of the planning
    });

    // The other tests need the real getBoundingClientRect
    afterEach(() => vi.restoreAllMocks());

    it('shows the whole planning without tabs on a desktop', async () => {
      const { element } = await render();

      expect(frame(element).style.getPropertyValue('--visible')).toBe('4');
      expect(element.querySelector('.planning-grid__tabs')).toBeNull();
      expect(scrollTo).toHaveBeenCalledWith({ left: 0, behavior: 'instant' });
    });

    it('shows one day on a mobile, with a tab per day, on today', async () => {
      const { element, text } = await render(planning, {}, 'mobile');

      expect(frame(element).style.getPropertyValue('--visible')).toBe('1');
      expect(element.querySelector('nav')?.getAttribute('aria-label')).toBe('Jours');
      expect(tabs(element).map(text)).toEqual(['V', 'S', 'D', 'L']);
      expect(tabs(element).map((tab) => tab.getAttribute('aria-label'))).toEqual([
        'Vendredi',
        'Samedi',
        'Dimanche',
        'Lundi',
      ]);
      expect(current(element)).toEqual(['Dimanche']);
      expect(scrollTo).toHaveBeenCalledWith({ left: 2 * columnWidth, behavior: 'instant' });
    });

    it('opens on the first day when today is not in the planning', async () => {
      vi.setSystemTime(new Date('2026-11-25T10:00:00')); // a Wednesday
      const { element } = await render(planning, {}, 'mobile');

      expect(current(element)).toEqual(['Vendredi']);
      expect(scrollTo).toHaveBeenCalledWith({ left: 0, behavior: 'instant' });
    });

    it('shows 3 days on a tablet around today, without going past the end', async () => {
      const { element } = await render(planning, {}, 'tablet');

      expect(frame(element).style.getPropertyValue('--visible')).toBe('3');
      expect(current(element)).toEqual(['Samedi', 'Dimanche', 'Lundi']);
      expect(scrollTo).toHaveBeenCalledWith({ left: columnWidth, behavior: 'instant' });
    });

    it('has no tabs on a tablet when all the days fit', async () => {
      const { element } = await render({ ...planning, dayCount: 3 }, {}, 'tablet');

      expect(frame(element).style.getPropertyValue('--visible')).toBe('3');
      expect(element.querySelector('.planning-grid__tabs')).toBeNull();
    });

    it('brings the day of a tab into view, centered on a tablet', async () => {
      const { fixture, element } = await render(planning, {}, 'tablet');

      tabs(element)[0].click();
      await fixture.whenStable();

      // 'auto' lets the CSS scroll smoothly, unless reduced motion
      expect(scrollTo).toHaveBeenLastCalledWith({ left: 0, behavior: 'auto' });
      expect(current(element)).toEqual(['Vendredi', 'Samedi', 'Dimanche']);
    });

    it('follows a swipe in the tabs', async () => {
      const { fixture, element } = await render(planning, {}, 'mobile');

      Object.defineProperty(frame(element), 'scrollLeft', { value: 3 * columnWidth - 20 });
      frame(element).dispatchEvent(new Event('scroll'));
      await fixture.whenStable();

      expect(current(element)).toEqual(['Lundi']);
    });
  });
});
