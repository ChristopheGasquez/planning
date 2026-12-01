import { DialogRef } from '@angular/cdk/dialog';
import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { of, throwError } from 'rxjs';

import { Planning } from '../../../core/models/planning.model';
import { PlanningApiService } from '../../../core/services/planning-api.service';
import { ToastService } from '../../../core/services/toast.service';
import { EventForm } from './event-form';

const h = (hours: number, minutes = 0) => hours * 60 + minutes;

// Monday to Wednesday, 8 h – 18 h
const planning: Planning = {
  id: 'p1',
  name: 'Planning Lucas',
  firstDay: 1,
  dayCount: 3,
  startMinute: h(8),
  endMinute: h(18),
  createdAt: '',
  updatedAt: '',
  categories: [
    { id: 'c1', name: 'École', color: 3, position: 0 },
    { id: 'c2', name: 'Sport', color: 1, position: 1 },
  ],
  events: [
    {
      id: 'e1',
      days: [3],
      startMinute: h(15, 45),
      endMinute: h(17),
      title: 'Judo',
      categoryId: 'c2',
      location: 'Dojo municipal',
      description: 'Ceinture jaune',
      createdAt: '',
      updatedAt: '',
    },
    {
      id: 'e2',
      days: [1, 3],
      startMinute: h(8, 30),
      endMinute: h(16, 30),
      title: 'École',
      categoryId: 'c1',
      location: null,
      description: null,
      createdAt: '',
      updatedAt: '',
    },
  ],
};

describe('EventForm', () => {
  const api = { createEvent: vi.fn(), updateEvent: vi.fn(), detachEvent: vi.fn() };
  const dialogRef = { close: vi.fn() };
  // Matrix params of the grid route, parent of the dialog
  let gridParams: Record<string, string> = {};
  const grid = {
    snapshot: {
      get paramMap() {
        return convertToParamMap(gridParams);
      },
    },
  };

  async function render(
    params: Record<string, string> = {},
    query: Record<string, string> = {},
    lang = 'fr',
  ) {
    await TestBed.configureTestingModule({
      imports: [
        EventForm,
        TranslocoTestingModule.forRoot({
          langs: {
            [lang]: {
              grid: { undefined: 'Non définie' },
              days: { 1: 'Lundi', 2: 'Mardi', 3: 'Mercredi' },
              daysInText: { 1: 'lundi', 2: 'mardi', 3: 'mercredi' },
              eventForm: {
                daysRequired: 'Choisissez au moins un jour.',
                category: 'Catégorie',
                duration: 'Durée : {{ duration }}',
                rangeOrder: 'La fin doit être après le début.',
                outOfRange: "L'événement doit rester entre {{ start }} et {{ end }}.",
              },
              form: { required: 'Ce champ est obligatoire.' },
              api: { validation: { field: 'Valeur invalide' } },
            },
          },
          translocoConfig: { availableLangs: [lang], defaultLang: lang },
          preloadLangs: true,
        }),
      ],
      providers: [
        provideRouter([]),
        { provide: PlanningApiService, useValue: api },
        { provide: DialogRef, useValue: dialogRef },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              data: { planning },
              paramMap: convertToParamMap({ id: 'p1', ...params }),
              queryParamMap: convertToParamMap(query),
            },
            parent: grid,
          },
        },
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(EventForm);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;

    const field = <T extends HTMLElement>(selector: string) => element.querySelector<T>(selector)!;
    const value = (selector: string) => field<HTMLInputElement>(selector).value;
    async function type(selector: string, text: string) {
      const input = field<HTMLInputElement>(selector);
      input.value = text;
      input.dispatchEvent(new Event('input'));
      await fixture.whenStable();
    }
    async function save() {
      field<HTMLFormElement>('form').dispatchEvent(new Event('submit'));
      await fixture.whenStable();
    }
    const text = (selector: string) => field(selector)?.textContent?.trim();
    async function openCategories() {
      field<HTMLButtonElement>('#event-category').click();
      await fixture.whenStable();
      // The menu is rendered in the CDK overlay
      return [...document.querySelectorAll<HTMLButtonElement>('.menu .menu__item')];
    }
    async function pickCategory(name: string) {
      (await openCategories()).find((item) => item.textContent?.trim() === name)!.click();
      await fixture.whenStable();
    }
    const days = () => text('.multi-select__value');
    async function toggleDay(name: string) {
      field<HTMLButtonElement>('.multi-select').click();
      await fixture.whenStable();
      // The list is rendered in the CDK overlay
      const boxes = document.querySelectorAll<HTMLInputElement>('.cdk-overlay-container input');
      [...boxes].find((box) => box.parentElement?.textContent?.trim() === name)!.click();
      field<HTMLButtonElement>('.multi-select').click();
      await fixture.whenStable();
    }
    const errors = () =>
      [...element.querySelectorAll('.field__error')].map((error) => error.textContent?.trim());

    return {
      fixture,
      element,
      field,
      value,
      type,
      save,
      text,
      days,
      toggleDay,
      errors,
      openCategories,
      pickCategory,
    };
  }

  beforeEach(() => {
    gridParams = {};
    api.createEvent.mockReturnValue(of({ id: 'e2' }));
    api.updateEvent.mockReturnValue(of({ id: 'e1' }));
  });

  afterEach(() => vi.resetAllMocks());

  describe('creation', () => {
    it('opens on the clicked slot, one hour long', async () => {
      const { field, value, text, days } = await render({}, { day: '2', start: String(h(9, 30)) });

      // Capitalized in CSS
      expect(days()).toBe('mardi');
      expect(value('#event-start')).toBe('09:30');
      expect(value('#event-end')).toBe('10:30');
      expect(text('#event-duration')).toBe('Durée : 1\u00a0h');
      expect(document.activeElement).toBe(field('#event-title'));
    });

    it('shows example placeholders in the text fields', async () => {
      const { field } = await render();

      expect(field<HTMLInputElement>('#event-title').placeholder).toBe(
        'eventForm.titlePlaceholder',
      );
      expect(field<HTMLInputElement>('#event-location').placeholder).toBe(
        'eventForm.locationPlaceholder',
      );
      expect(field<HTMLTextAreaElement>('#event-description').placeholder).toBe(
        'eventForm.descriptionPlaceholder',
      );
    });

    it('cuts the default hour at the range end', async () => {
      const { value } = await render({}, { day: '1', start: String(h(17, 30)) });

      expect(value('#event-start')).toBe('17:30');
      expect(value('#event-end')).toBe('18:00');
    });

    it('falls back to the first day for a day out of the planning', async () => {
      const { days, value } = await render({}, { day: '6', start: String(h(9)) });

      expect(days()).toBe('lundi');
      expect(value('#event-start')).toBe('09:00');
    });

    it.each([{ start: String(h(19)) }, { start: String(h(7)) }, { start: 'x' }])(
      'falls back to the range start for $start',
      async ({ start }) => {
        const { value } = await render({}, { day: '2', start });

        expect(value('#event-start')).toBe('08:00');
        expect(value('#event-end')).toBe('09:00');
      },
    );

    it('creates the event, empty optional fields cleared', async () => {
      const { type, save, pickCategory } = await render({}, { day: '1', start: String(h(8)) });

      await type('#event-title', '  École ');
      await type('#event-location', '   ');
      await pickCategory('École');
      await save();

      expect(api.createEvent).toHaveBeenCalledWith('p1', {
        title: 'École',
        days: [1],
        startMinute: h(8),
        endMinute: h(9),
        categoryId: 'c1',
        location: null,
        description: null,
      });
      expect(TestBed.inject(ToastService).toasts()).toMatchObject([
        { key: 'eventForm.saved.create' },
      ]);
      expect(dialogRef.close).toHaveBeenCalled();
    });
  });

  describe('filters of the grid (spec 8)', () => {
    async function saveIn(category: string, filters?: string) {
      if (filters) {
        gridParams = { categories: filters };
      }
      const { save, pickCategory } = await render({ eventId: 'e1' });
      const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
      await pickCategory(category);
      await save();
      return navigate;
    }

    it('adds the category of the saved event to the filters that would hide it', async () => {
      const navigate = await saveIn('École', 'c2,none');

      expect(navigate).toHaveBeenCalledWith(['.', { categories: 'c1,c2,none' }], {
        relativeTo: grid,
      });
      expect(dialogRef.close).not.toHaveBeenCalled();
      expect(TestBed.inject(ToastService).toasts()).toMatchObject([
        { key: 'eventForm.saved.edit' },
      ]);
    });

    it('adds "Non définie" for an event without category', async () => {
      const navigate = await saveIn('Non définie', 'c1');

      expect(navigate).toHaveBeenCalledWith(['.', { categories: 'c1,none' }], {
        relativeTo: grid,
      });
    });

    it('leaves the filters alone when they show the event', async () => {
      const navigate = await saveIn('Sport', 'c2');

      expect(navigate).not.toHaveBeenCalled();
      expect(dialogRef.close).toHaveBeenCalled();
    });

    it.each([undefined, 'removed-category'])(
      'leaves the filters alone when every event shows (%s)',
      async (filters) => {
        const navigate = await saveIn('École', filters);

        expect(navigate).not.toHaveBeenCalled();
        expect(dialogRef.close).toHaveBeenCalled();
      },
    );
  });

  describe('edition', () => {
    it('fills the form with the event and saves it', async () => {
      const { value, days, type, save, text } = await render({ eventId: 'e1' });

      expect(text('#event-form-title')).toBe('eventForm.title.edit');
      expect(value('#event-title')).toBe('Judo');
      expect(days()).toBe('mercredi');
      expect(value('#event-start')).toBe('15:45');
      expect(value('#event-end')).toBe('17:00');
      expect(text('#event-category')).toBe('Sport');
      expect(value('#event-location')).toBe('Dojo municipal');
      expect(value('#event-description')).toBe('Ceinture jaune');
      expect(text('#event-duration')).toBe('Durée : 1\u00a0h\u00a015');

      await type('#event-end', '17:58');
      await save();

      expect(api.updateEvent).toHaveBeenCalledWith(
        'p1',
        'e1',
        expect.objectContaining({ endMinute: h(17, 58), categoryId: 'c2' }),
      );
      expect(api.createEvent).not.toHaveBeenCalled();
      expect(TestBed.inject(ToastService).toasts()).toMatchObject([
        { key: 'eventForm.saved.edit' },
      ]);
    });
  });

  describe('series (spec 5.4)', () => {
    it('edits every day of a series, its days included', async () => {
      const { text, days, toggleDay, save } = await render({ eventId: 'e2' });

      expect(text('#event-form-title')).toBe('eventForm.title.editSeries');
      expect(days()).toBe('lundi, mercredi');
      await toggleDay('Mardi');
      await save();

      expect(api.updateEvent).toHaveBeenCalledWith(
        'p1',
        'e2',
        expect.objectContaining({ days: [1, 2, 3], title: 'École' }),
      );
      expect(TestBed.inject(ToastService).toasts()).toMatchObject([
        { key: 'eventForm.saved.editSeries' },
      ]);
    });

    it('needs at least one day', async () => {
      const { toggleDay, save, errors } = await render({ eventId: 'e2' });

      await toggleDay('Lundi');
      await toggleDay('Mercredi');
      await save();

      expect(errors()).toEqual(['Choisissez au moins un jour.']);
      expect(api.updateEvent).not.toHaveBeenCalled();
    });

    it('duplicates a series with all its days', async () => {
      const { save } = await render({}, { from: 'e2' });

      await save();

      expect(api.createEvent).toHaveBeenCalledWith('p1', expect.objectContaining({ days: [1, 3] }));
    });

    it('detaches the day of the URL, which gets a single day', async () => {
      api.detachEvent.mockReturnValue(of({ series: { id: 'e2' }, event: { id: 'e3' } }));
      const { text, field, fixture, type, save } = await render({ eventId: 'e2' }, { day: '3' });

      expect(text('#event-form-title')).toBe('eventForm.title.detach');
      expect(field('.multi-select')).toBeNull();
      const day = field<HTMLSelectElement>('#event-day');
      expect(day.selectedIndex).toBe(2);
      day.selectedIndex = 1;
      day.dispatchEvent(new Event('change'));
      await fixture.whenStable();
      await type('#event-start', '14:00');
      await save();

      expect(api.detachEvent).toHaveBeenCalledWith('p1', 'e2', {
        day: 3,
        event: {
          title: 'École',
          days: [2],
          startMinute: h(14),
          endMinute: h(16, 30),
          categoryId: 'c1',
          location: null,
          description: null,
        },
      });
      expect(api.updateEvent).not.toHaveBeenCalled();
      expect(TestBed.inject(ToastService).toasts()).toMatchObject([
        { key: 'eventForm.saved.detach' },
      ]);
    });

    it.each([
      { eventId: 'e2', day: '2', title: 'eventForm.title.editSeries' },
      { eventId: 'e1', day: '3', title: 'eventForm.title.edit' },
    ])(
      'edits the whole event for a day out of a series ($eventId, $day)',
      async ({ eventId, day, title }) => {
        const { text, field } = await render({ eventId }, { day });

        expect(text('#event-form-title')).toBe(title);
        expect(field('#event-day')).toBeNull();
        expect(field('.multi-select')).not.toBeNull();
      },
    );
  });

  describe('duplication', () => {
    it('creates a new event with the same values', async () => {
      const { save } = await render({}, { from: 'e1' });

      await save();

      expect(api.createEvent).toHaveBeenCalledWith('p1', {
        title: 'Judo',
        days: [3],
        startMinute: h(15, 45),
        endMinute: h(17),
        categoryId: 'c2',
        location: 'Dojo municipal',
        description: 'Ceinture jaune',
      });
      expect(api.updateEvent).not.toHaveBeenCalled();
      expect(TestBed.inject(ToastService).toasts()).toMatchObject([
        { key: 'eventForm.saved.duplicate' },
      ]);
    });
  });

  describe('rules', () => {
    it('blocks a blank title', async () => {
      const { save, errors } = await render();

      await save();

      expect(errors()).toEqual(['Ce champ est obligatoire.']);
      expect(api.createEvent).not.toHaveBeenCalled();
    });

    it('blocks an end before the start, without a duration', async () => {
      const { type, save, errors, text } = await render({ eventId: 'e1' });

      await type('#event-end', '15:00');
      expect(text('#event-duration')).toBe('Durée : —');
      await save();

      expect(errors()).toEqual(['La fin doit être après le début.']);
      expect(api.updateEvent).not.toHaveBeenCalled();
    });

    it('blocks an event out of the range', async () => {
      const { type, save, errors } = await render({ eventId: 'e1' });

      await type('#event-end', '18:30');
      await save();

      expect(errors()).toEqual(["L'événement doit rester entre 8\u00a0h et 18\u00a0h."]);
      expect(api.updateEvent).not.toHaveBeenCalled();
    });

    it('shows the duration in English', async () => {
      const { text } = await render({ eventId: 'e1' }, {}, 'en');

      expect(text('#event-duration')).toBe('Durée : 1\u00a0h\u00a015\u00a0min');
    });
  });

  describe('errors', () => {
    it('puts the validation errors on the fields and stays open', async () => {
      api.updateEvent.mockReturnValue(
        throwError(
          () =>
            new HttpErrorResponse({
              status: 400,
              error: {
                code: 'validation.failed',
                params: { fields: [{ key: 'title', code: 'validation.title.maxLength' }] },
              },
            }),
        ),
      );
      const { save, errors } = await render({ eventId: 'e1' });

      await save();

      expect(errors()).toEqual(['Valeur invalide']);
      expect(dialogRef.close).not.toHaveBeenCalled();
    });

    it('shows the other errors in a toast and stays open', async () => {
      api.createEvent.mockReturnValue(
        throwError(
          () => new HttpErrorResponse({ status: 409, error: { code: 'planning.limit.events' } }),
        ),
      );
      const { save } = await render({}, { from: 'e1' });

      await save();

      expect(TestBed.inject(ToastService).toasts()).toMatchObject([
        { key: 'api.planning.limit.events' },
      ]);
      expect(dialogRef.close).not.toHaveBeenCalled();
    });

    it('closes on the close and cancel buttons', async () => {
      const { element } = await render();

      element.querySelector<HTMLButtonElement>('.dialog__close')!.click();
      element.querySelector<HTMLButtonElement>('.dialog__actions .btn:not(.btn--primary)')!.click();

      expect(dialogRef.close).toHaveBeenCalledTimes(2);
    });
  });

  describe('category picker', () => {
    const swatch = (element: Element) => element.querySelector<HTMLElement>('.swatch')!;

    it('shows "Non définie" by default, with the label and value as its name', async () => {
      const { field, text } = await render();
      const picker = field('#event-category');

      expect(text('#event-category')).toBe('Non définie');
      expect(swatch(picker).classList).toContain('swatch--nd');
      expect(picker.getAttribute('aria-labelledby')).toBe('event-category-label event-category');
      expect(text('#event-category-label')).toBe('Catégorie');
    });

    it('shows the tint and name of the event category', async () => {
      const { field, text } = await render({ eventId: 'e1' });

      expect(text('#event-category')).toBe('Sport');
      expect(swatch(field('#event-category')).style.getPropertyValue('--pla-cat')).toBe(
        'var(--pla-color-cat-1)',
      );
    });

    it('shows "Non définie" for an unknown category', async () => {
      planning.events[0].categoryId = 'gone';
      try {
        const { text } = await render({ eventId: 'e1' });
        expect(text('#event-category')).toBe('Non définie');
      } finally {
        planning.events[0].categoryId = 'c2';
      }
    });

    it('lists "Non définie" then the categories, each with its tint, the chosen one checked', async () => {
      const { openCategories } = await render({ eventId: 'e1' });

      const items = await openCategories();

      expect(items.map((item) => item.textContent?.trim())).toEqual([
        'Non définie',
        'École',
        'Sport',
      ]);
      expect(swatch(items[0]).classList).toContain('swatch--nd');
      expect(swatch(items[1]).style.getPropertyValue('--pla-cat')).toBe('var(--pla-color-cat-3)');
      expect(items.map((item) => item.getAttribute('aria-checked'))).toEqual([
        'false',
        'false',
        'true',
      ]);
    });

    it('sets the chosen category, or none, in the form', async () => {
      const { fixture, text, pickCategory } = await render({ eventId: 'e1' });
      const form = fixture.componentInstance['form'];

      await pickCategory('École');
      expect(text('#event-category')).toBe('École');
      expect(form.controls.categoryId.value).toBe('c1');
      expect(form.controls.categoryId.dirty).toBe(true);

      await pickCategory('Non définie');
      expect(text('#event-category')).toBe('Non définie');
      expect(form.controls.categoryId.value).toBeNull();
    });
  });
});
