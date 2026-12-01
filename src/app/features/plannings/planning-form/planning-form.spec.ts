import { DialogRef } from '@angular/cdk/dialog';
import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, Router } from '@angular/router';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { of, throwError } from 'rxjs';

import { Planning } from '../../../core/models/planning.model';
import { PlanningApiService } from '../../../core/services/planning-api.service';
import { ToastService } from '../../../core/services/toast.service';
import { PlanningForm } from './planning-form';

const h = (hours: number, minutes = 0) => hours * 60 + minutes;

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
  categories: [
    { id: 'c1', name: 'École', color: 3, position: 0 },
    { id: 'c2', name: 'Sport', color: 1, position: 1 },
  ],
  events: [
    {
      id: 'e1',
      days: [5],
      startMinute: h(8, 30),
      endMinute: h(16, 30),
      title: 'École',
      categoryId: 'c2',
      location: null,
      description: null,
      createdAt: '',
      updatedAt: '',
    },
  ],
};

describe('PlanningForm', () => {
  const api = { create: vi.fn(), update: vi.fn() };
  const dialogRef = { close: vi.fn() };
  const router = { navigate: vi.fn() };

  async function render(mode: string, id?: string, events?: string) {
    await TestBed.configureTestingModule({
      imports: [
        PlanningForm,
        TranslocoTestingModule.forRoot({
          langs: {
            fr: {
              days: { 1: 'Lundi', 5: 'Vendredi' },
              form: { required: 'Ce champ est obligatoire.' },
              api: { validation: { field: 'Valeur invalide' } },
              planningForm: {
                copyName: 'Copie de {{ name }}',
                rangeOrder: 'La fin doit être après le début.',
                colors: {
                  1: 'Vert',
                  2: 'Orange',
                  3: 'Bleu',
                  4: 'Violet',
                  5: 'Jaune',
                  6: 'Turquoise',
                  7: 'Rouge',
                  8: 'Rose',
                  9: 'Gris foncé',
                  10: 'Gris clair',
                },
              },
            },
          },
          translocoConfig: { availableLangs: ['fr'], defaultLang: 'fr' },
        }),
      ],
      providers: [
        { provide: PlanningApiService, useValue: api },
        { provide: DialogRef, useValue: dialogRef },
        { provide: Router, useValue: router },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              data: { mode, planning: id ? planning : undefined },
              paramMap: convertToParamMap(id ? { id } : {}),
              queryParamMap: convertToParamMap(events ? { events } : {}),
            },
          },
        },
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(PlanningForm);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;

    const field = <T extends HTMLElement>(selector: string) => element.querySelector<T>(selector)!;
    async function type(selector: string, value: string) {
      const input = field<HTMLInputElement>(selector);
      input.value = value;
      input.dispatchEvent(new Event('input'));
      await fixture.whenStable();
    }
    async function save() {
      field<HTMLFormElement>('form').dispatchEvent(new Event('submit'));
      await fixture.whenStable();
    }
    const categoryNames = () =>
      [...element.querySelectorAll<HTMLInputElement>('.category-row .input')].map(
        (input) => input.value,
      );

    return {
      fixture,
      element,
      field,
      type,
      save,
      categoryNames,
      toast: TestBed.inject(ToastService),
    };
  }

  beforeEach(() => {
    api.create.mockReturnValue(of({ id: 'p2' }));
    api.update.mockReturnValue(of(planning));
  });

  afterEach(() => vi.resetAllMocks());

  describe('creation', () => {
    it('focuses the name on opening', async () => {
      const { field } = await render('create');

      expect(document.activeElement).toBe(field('#planning-name'));
    });

    it('shows example placeholders in the name fields', async () => {
      const { field, element } = await render('create');

      expect(field<HTMLInputElement>('#planning-name').placeholder).toBe(
        'planningForm.namePlaceholder',
      );
      expect(element.querySelector<HTMLInputElement>('.category-row .input')!.placeholder).toBe(
        'planningForm.categoryNamePlaceholder',
      );
    });

    it('proposes one default category per tint', async () => {
      const { categoryNames } = await render('create');

      expect(categoryNames()).toEqual(['Vert', 'Orange', 'Bleu', 'Violet', 'Jaune']);
    });

    it('creates the planning from the form', async () => {
      const { type, save, toast } = await render('create');

      await type('#planning-name', '  Planning Lucas ');
      await type('#planning-start', '20:00');
      await type('#planning-end', '00:00');
      await save();

      expect(api.create).toHaveBeenCalledWith({
        name: 'Planning Lucas',
        firstDay: 1,
        dayCount: 5,
        startMinute: h(20),
        endMinute: h(24),
        categories: [
          { name: 'Vert', color: 1 },
          { name: 'Orange', color: 2 },
          { name: 'Bleu', color: 3 },
          { name: 'Violet', color: 4 },
          { name: 'Jaune', color: 5 },
        ],
      });
      expect(toast.toasts()).toMatchObject([{ key: 'planningForm.saved.create' }]);
      // Opens the new planning: leaving the list closes the dialog
      expect(router.navigate).toHaveBeenCalledWith(['/plannings', 'p2']);
      expect(dialogRef.close).not.toHaveBeenCalled();
    });
  });

  describe('edition', () => {
    it('fills the form with the planning', async () => {
      const { field, categoryNames } = await render('edit', 'p1');

      expect(field<HTMLInputElement>('#planning-name').value).toBe('Planning Lucas');
      expect(field<HTMLSelectElement>('#planning-first-day').selectedIndex).toBe(4);
      expect(field<HTMLSelectElement>('#planning-last-day').selectedIndex).toBe(0);
      expect(field<HTMLInputElement>('#planning-start').value).toBe('08:00');
      expect(field<HTMLInputElement>('#planning-end').value).toBe('18:00');
      expect(categoryNames()).toEqual(['École', 'Sport']);
    });

    it('saves the draft and keeps the category ids', async () => {
      const { field, fixture, save, toast } = await render('edit', 'p1');

      const lastDay = field<HTMLSelectElement>('#planning-last-day');
      lastDay.selectedIndex = 6;
      lastDay.dispatchEvent(new Event('change'));
      await fixture.whenStable();
      await save();

      expect(api.update).toHaveBeenCalledWith('p1', {
        name: 'Planning Lucas',
        firstDay: 5,
        dayCount: 3,
        startMinute: h(8),
        endMinute: h(18),
        categories: [
          { id: 'c1', name: 'École', color: 3 },
          { id: 'c2', name: 'Sport', color: 1 },
        ],
      });
      expect(toast.toasts()).toMatchObject([{ key: 'planningForm.saved.edit' }]);
      expect(dialogRef.close).toHaveBeenCalled();
    });

    it('closes without saving on the close and cancel buttons', async () => {
      const { field, fixture } = await render('edit', 'p1');

      field<HTMLButtonElement>('.dialog__close').click();
      field<HTMLButtonElement>('.dialog__actions .btn:not(.btn--primary)').click();
      await fixture.whenStable();

      expect(dialogRef.close).toHaveBeenCalledTimes(2);
      expect(api.update).not.toHaveBeenCalled();
    });
  });

  describe('duplication', () => {
    it('copies the structure without events', async () => {
      const { field, save } = await render('duplicate', 'p1');

      expect(field<HTMLInputElement>('#planning-name').value).toBe('Copie de Planning Lucas');
      await save();

      expect(api.create).toHaveBeenCalledWith({
        name: 'Copie de Planning Lucas',
        firstDay: 5,
        dayCount: 4,
        startMinute: h(8),
        endMinute: h(18),
        categories: [
          { name: 'École', color: 3 },
          { name: 'Sport', color: 1 },
        ],
      });
    });

    it('copies the events with their category index', async () => {
      const { save, toast } = await render('duplicate', 'p1', 'true');

      await save();

      expect(api.create.mock.calls[0][0].events).toEqual([
        {
          days: [5],
          startMinute: h(8, 30),
          endMinute: h(16, 30),
          title: 'École',
          categoryIndex: 1,
          location: null,
          description: null,
        },
      ]);
      expect(toast.toasts()).toMatchObject([{ key: 'planningForm.saved.duplicate' }]);
      // The copy shows in the list
      expect(dialogRef.close).toHaveBeenCalled();
      expect(router.navigate).not.toHaveBeenCalled();
    });
  });

  describe('input', () => {
    it('blocks a blank name', async () => {
      const { element, type, save } = await render('create');

      await type('#planning-name', '   ');
      await save();

      expect(api.create).not.toHaveBeenCalled();
      expect(element.querySelector('.field__error')?.textContent).toContain(
        'Ce champ est obligatoire.',
      );
    });

    it('blocks an end before the start', async () => {
      const { element, type, save } = await render('create');

      await type('#planning-name', 'Planning Lucas');
      await type('#planning-end', '07:00');
      await save();

      expect(api.create).not.toHaveBeenCalled();
      expect(element.textContent).toContain('La fin doit être après le début.');
    });

    it('adds and removes categories', async () => {
      const { element, fixture, field, categoryNames } = await render('create');

      field<HTMLButtonElement>('.planning-form__add').click();
      await fixture.whenStable();
      expect(categoryNames()).toEqual(['Vert', 'Orange', 'Bleu', 'Violet', 'Jaune', 'Turquoise']);
      // The new category takes the next tint, after the five default ones, and its name
      expect(
        element
          .querySelectorAll<HTMLElement>('.category-row__color')[5]
          .style.getPropertyValue('--pla-cat'),
      ).toBe('var(--pla-color-cat-6)');

      element.querySelectorAll<HTMLButtonElement>('.category-row__remove')[1].click();
      await fixture.whenStable();
      expect(categoryNames()).toEqual(['Vert', 'Bleu', 'Violet', 'Jaune', 'Turquoise']);
    });

    it('focuses the new category, its name selected, and keeps the add button in view', async () => {
      const scrollIntoView = vi.fn();
      // jsdom does not scroll
      Element.prototype.scrollIntoView = scrollIntoView;
      const { element, fixture, field } = await render('create');
      const add = field<HTMLButtonElement>('.planning-form__add');

      add.click();
      await fixture.whenStable();

      const names = element.querySelectorAll<HTMLInputElement>('.category-row .input');
      const name = names[names.length - 1];
      expect(document.activeElement).toBe(name);
      // Typing replaces the tint name
      expect([name.selectionStart, name.selectionEnd]).toEqual([0, 'Turquoise'.length]);
      expect(scrollIntoView).toHaveBeenCalledWith({ block: 'nearest' });
      expect(scrollIntoView.mock.contexts[0]).toBe(add);
    });

    it('gives a new category the least used tint', async () => {
      const { element, fixture, field } = await render('create');
      const colors = () =>
        [...element.querySelectorAll<HTMLElement>('.category-row__color')].map((color) =>
          color.style.getPropertyValue('--pla-cat').replace(/\D/g, ''),
        );

      const add = async (count: number) => {
        for (let index = 0; index < count; index++) {
          field<HTMLButtonElement>('.planning-form__add').click();
          await fixture.whenStable();
        }
      };

      // Remove Orange then add: Orange is the first free tint
      element.querySelectorAll<HTMLButtonElement>('.category-row__remove')[1].click();
      await fixture.whenStable();
      await add(1);
      expect(colors()).toEqual(['1', '3', '4', '5', '2']);

      // Then the tints that no default category takes
      await add(5);
      expect(colors()).toEqual(['1', '3', '4', '5', '2', '6', '7', '8', '9', '10']);

      // Every tint used: back to the first one
      await add(1);
      expect(colors().at(-1)).toBe('1');
    });

    it('stops adding categories at the limit', async () => {
      const { fixture, field, categoryNames } = await render('create');
      const add = field<HTMLButtonElement>('.planning-form__add');

      for (let count = 5; count < 20; count++) {
        add.click();
      }
      await fixture.whenStable();

      expect(categoryNames()).toHaveLength(20);
      expect(add.disabled).toBe(true);
    });

    it('changes a category tint from the menu', async () => {
      const { element, fixture } = await render('create');
      const color = element.querySelector<HTMLButtonElement>('.category-row__color')!;

      color.click();
      await fixture.whenStable();
      const options = [
        ...document.querySelectorAll<HTMLButtonElement>('.menu [role="menuitemradio"]'),
      ];
      expect(options.map((option) => option.textContent?.trim())).toEqual([
        'Vert',
        'Orange',
        'Bleu',
        'Violet',
        'Jaune',
        'Turquoise',
        'Rouge',
        'Rose',
        'Gris foncé',
        'Gris clair',
      ]);
      expect(options.map((option) => option.getAttribute('aria-checked'))).toEqual([
        'true',
        ...Array(9).fill('false'),
      ]);
      options[9].click();
      await fixture.whenStable();

      expect(color.style.getPropertyValue('--pla-cat')).toBe('var(--pla-color-cat-10)');
    });
  });

  describe('API errors', () => {
    it('puts the validation errors on the fields and stays open', async () => {
      api.update.mockReturnValue(
        throwError(
          () =>
            new HttpErrorResponse({
              status: 400,
              error: {
                code: 'validation.failed',
                params: {
                  fields: [{ key: 'categories.0.name', code: 'validation.name.maxLength' }],
                },
              },
            }),
        ),
      );
      const { element, save, toast } = await render('edit', 'p1');

      await save();

      expect(element.querySelector('.category-row__error')?.textContent).toContain(
        'Valeur invalide',
      );
      expect(toast.toasts()).toEqual([]);
      expect(dialogRef.close).not.toHaveBeenCalled();
    });

    it('shows the other errors in a toast and stays open', async () => {
      api.create.mockReturnValue(
        throwError(
          () =>
            new HttpErrorResponse({
              status: 409,
              error: { code: 'planning.limit.plannings', params: { max: 50 } },
            }),
        ),
      );
      const { type, save, field, toast } = await render('create');

      await type('#planning-name', 'Planning Lucas');
      await save();

      expect(toast.toasts()).toMatchObject([
        { key: 'api.planning.limit.plannings', params: { max: 50 } },
      ]);
      expect(dialogRef.close).not.toHaveBeenCalled();
      expect(field<HTMLButtonElement>('button[type="submit"]').disabled).toBe(false);
    });
  });

  describe('save alert', () => {
    // The save alert opens in the CDK overlay
    const alert = () => document.querySelector<HTMLElement>('app-save-alert');
    const alertButton = (index: number) =>
      alert()!.querySelectorAll<HTMLButtonElement>('.dialog__actions button')[index];

    const renderForm = (mode: string, events?: string) => render(mode, 'p1', events);

    it('asks before removing events, and cancel keeps the form', async () => {
      const form = await renderForm('edit');

      // The Friday event starts at 8:30: a 9:00 start cuts it
      await form.type('#planning-start', '09:00');
      await form.save();

      expect(alert()).not.toBeNull();
      expect(api.update).not.toHaveBeenCalled();

      alertButton(0).click();
      await form.fixture.whenStable();

      expect(api.update).not.toHaveBeenCalled();
      expect(dialogRef.close).not.toHaveBeenCalled();
    });

    it('saves once confirmed', async () => {
      const form = await renderForm('edit');

      await form.type('#planning-start', '09:00');
      await form.save();
      alertButton(1).click();
      await form.fixture.whenStable();

      expect(api.update).toHaveBeenCalledWith('p1', expect.objectContaining({ startMinute: h(9) }));
      expect(dialogRef.close).toHaveBeenCalled();
    });

    it('saves at once when nothing is removed or cut', async () => {
      const form = await renderForm('edit');

      await form.type('#planning-end', '19:00');
      await form.save();

      expect(alert()).toBeNull();
      expect(api.update).toHaveBeenCalled();
    });

    it('asks before a copy loses events, without the categories', async () => {
      const form = await renderForm('duplicate', 'true');

      // The copy drops a category and runs Saturday to Thursday: the Friday event is lost
      form.element.querySelectorAll<HTMLButtonElement>('.category-row__remove')[1].click();
      await form.fixture.whenStable();
      const firstDay = form.field<HTMLSelectElement>('#planning-first-day');
      firstDay.selectedIndex = 5;
      firstDay.dispatchEvent(new Event('change'));
      await form.fixture.whenStable();
      const lastDay = form.field<HTMLSelectElement>('#planning-last-day');
      lastDay.selectedIndex = 3;
      lastDay.dispatchEvent(new Event('change'));
      await form.fixture.whenStable();
      await form.save();

      expect(alert()?.textContent).toContain('saveAlert.removedDays');
      expect(alert()?.textContent).not.toContain('saveAlert.removedCategory');
      expect(api.create).not.toHaveBeenCalled();
    });

    it('never asks for a copy without events', async () => {
      const form = await renderForm('duplicate');

      await form.type('#planning-start', '09:00');
      await form.save();

      expect(alert()).toBeNull();
      expect(api.create).toHaveBeenCalled();
    });
  });
});
