import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { BehaviorSubject, of, throwError } from 'rxjs';

import { Planning, PlanningEvent } from '../../../core/models/planning.model';
import { PlanningApiService } from '../../../core/services/planning-api.service';
import { ToastService } from '../../../core/services/toast.service';
import { PlanningGrid } from './planning-grid';

const h = (hours: number, minutes = 0) => hours * 60 + minutes;

function event(id: string, day: number, start: number, end: number, extra = {}): PlanningEvent {
  return {
    id,
    day,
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

describe('PlanningGrid', () => {
  const get = vi.fn();
  let data: BehaviorSubject<{ planning: Planning }>;

  async function render(value = planning) {
    data = new BehaviorSubject({ planning: value });
    await TestBed.configureTestingModule({
      imports: [
        PlanningGrid,
        TranslocoTestingModule.forRoot({
          langs: {
            fr: {
              days: { 1: 'Lundi', 5: 'Vendredi', 6: 'Samedi', 7: 'Dimanche' },
              grid: {
                back: 'Mes plannings',
                edit: 'Modifier le planning',
                undefined: 'Non défini',
              },
            },
          },
          translocoConfig: { availableLangs: ['fr'], defaultLang: 'fr' },
          preloadLangs: true,
        }),
      ],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { data } },
        { provide: PlanningApiService, useValue: { get } },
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

  it('shows the block content in the spec order, with its category tint', async () => {
    const { block, text } = await render();

    const school = block('École');
    expect([...school.querySelectorAll('span')].map(text)).toEqual([
      'École',
      'Classe de CE2',
      'École Jules Ferry',
      'École',
      '8 h 30 – 16 h 30',
    ]);
    expect(school.classList).toContain('cat');
    expect(school.style.getPropertyValue('--pla-cat')).toBe('var(--pla-color-cat-3)');
  });

  it('shows "Non défini" without a category or with an unknown one', async () => {
    const { block, text } = await render();

    for (const title of ['Piscine', 'Judo']) {
      expect(block(title).classList).toContain('nd');
      expect(text(block(title))).toContain('Non défini');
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
});
