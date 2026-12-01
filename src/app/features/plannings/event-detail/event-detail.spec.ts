import { DialogRef } from '@angular/cdk/dialog';
import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { of, throwError } from 'rxjs';

import { Planning, PlanningEvent } from '../../../core/models/planning.model';
import { ConfirmService } from '../../../core/services/confirm.service';
import { PlanningApiService } from '../../../core/services/planning-api.service';
import { ToastService } from '../../../core/services/toast.service';
import { EventDetail } from './event-detail';

const h = (hours: number, minutes = 0) => hours * 60 + minutes;

const judo: PlanningEvent = {
  id: 'e1',
  days: [3],
  startMinute: h(15, 45),
  endMinute: h(17),
  title: 'Judo',
  categoryId: 'c2',
  location: 'Dojo municipal',
  description: 'Ceinture jaune.\nPrévoir le kimono.',
  createdAt: '',
  updatedAt: '',
};

const planning: Planning = {
  id: 'p1',
  name: 'Planning Lucas',
  firstDay: 1,
  dayCount: 5,
  startMinute: h(8),
  endMinute: h(18),
  createdAt: '',
  updatedAt: '',
  categories: [{ id: 'c2', name: 'Sport', color: 1, position: 0 }],
  events: [
    judo,
    { ...judo, id: 'e2', title: 'Piscine', categoryId: null, location: null, description: null },
    { ...judo, id: 'e3', title: 'Musique', categoryId: 'gone' },
    { ...judo, id: 'e4', title: 'Natation', days: [1, 3, 5] },
  ],
};

describe('EventDetail', () => {
  const api = { deleteEvent: vi.fn(), updateEvent: vi.fn() };
  const ask = vi.fn();
  const choose = vi.fn();
  const dialogRef = { close: vi.fn() };

  async function render(eventId = 'e1', query: Record<string, string> = {}) {
    await TestBed.configureTestingModule({
      imports: [
        EventDetail,
        TranslocoTestingModule.forRoot({
          langs: {
            fr: {
              days: { 1: 'Lundi', 3: 'Mercredi' },
              daysInText: { 3: 'mercredi', 5: 'vendredi' },
              grid: { undefined: 'Non définie' },
              eventForm: { category: 'Catégorie', location: 'Lieu', description: 'Description' },
              eventDetail: {
                when: 'Quand',
                actions: "Actions de l'événement {{ title }}",
                edit: 'Modifier',
                editSeries: 'Modifier la série',
                editDay: 'Modifier ce jour seulement',
                duplicate: 'Dupliquer',
                delete: 'Supprimer…',
              },
            },
          },
          translocoConfig: { availableLangs: ['fr'], defaultLang: 'fr' },
          preloadLangs: true,
        }),
      ],
      providers: [
        provideRouter([]),
        { provide: PlanningApiService, useValue: api },
        { provide: ConfirmService, useValue: { ask, choose } },
        { provide: DialogRef, useValue: dialogRef },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              data: { planning },
              paramMap: convertToParamMap({ id: 'p1', eventId }),
              queryParamMap: convertToParamMap(query),
            },
          },
        },
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(EventDetail);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    const text = (node: Element | null | undefined) =>
      node?.textContent?.replace(/\s+/g, ' ').trim();
    const info = () =>
      [...element.querySelectorAll('dt')].map((term) => [
        text(term),
        text(term.nextElementSibling),
      ]);
    async function openMenu() {
      element.querySelector<HTMLButtonElement>('.btn-menu')!.click();
      await fixture.whenStable();
      // The menu is rendered in the CDK overlay
      return [...document.querySelectorAll<HTMLElement>('.menu .menu__item')];
    }
    return { fixture, element, text, info, openMenu, toast: TestBed.inject(ToastService) };
  }

  afterEach(() => vi.resetAllMocks());

  it('shows the event with its day, times, duration, category, location and description', async () => {
    const { element, text, info } = await render();

    expect(text(element.querySelector('#event-detail-title'))).toBe('Judo');
    expect(info()).toEqual([
      ['Quand', 'Mercredi, 15 h 45 – 17 h (1 h 15)'],
      ['Catégorie', 'Sport'],
      ['Lieu', 'Dojo municipal'],
      ['Description', 'Ceinture jaune. Prévoir le kimono.'],
    ]);
    const swatch = element.querySelector<HTMLElement>('.swatch')!;
    expect(swatch.style.getPropertyValue('--pla-cat')).toBe('var(--pla-color-cat-1)');
  });

  it('names every day of a series, as a sentence', async () => {
    const { info } = await render('e4');

    expect(info()[0]).toEqual(['Quand', 'Lundi, mercredi, vendredi, 15 h 45 – 17 h (1 h 15)']);
  });

  it('shows "Non définie" and hides the empty fields', async () => {
    const { element, info } = await render('e2');

    expect(info()).toEqual([
      ['Quand', 'Mercredi, 15 h 45 – 17 h (1 h 15)'],
      ['Catégorie', 'Non définie'],
    ]);
    expect(element.querySelector('.swatch--nd')).not.toBeNull();
  });

  it('shows "Non définie" for an unknown category', async () => {
    const { info } = await render('e3');

    expect(info()[1]).toEqual(['Catégorie', 'Non définie']);
  });

  it('closes on the close button', async () => {
    const { element } = await render();

    element.querySelector<HTMLButtonElement>('.dialog__close')!.click();

    expect(dialogRef.close).toHaveBeenCalled();
  });

  it('offers to edit, duplicate or delete the event', async () => {
    const { element, text, openMenu } = await render();
    expect(element.querySelector('.btn-menu')?.getAttribute('aria-label')).toBe(
      "Actions de l'événement Judo",
    );

    const items = await openMenu();

    // Their hrefs, relative to the real route tree, are checked in the routes spec
    expect(items.map(text)).toEqual(['Modifier', 'Dupliquer', 'Supprimer…']);
  });

  it('offers to edit the series or the clicked day of a series', async () => {
    const { text, openMenu } = await render('e4', { day: '3' });

    expect((await openMenu()).map(text)).toEqual([
      'Modifier la série',
      'Modifier ce jour seulement',
      'Dupliquer',
      'Supprimer…',
    ]);
  });

  it.each<Record<string, string>>([{}, { day: '2' }])(
    'offers to edit the series only without one of its days (%o)',
    async (query) => {
      const { text, openMenu } = await render('e4', query);

      expect((await openMenu()).map(text)).toEqual([
        'Modifier la série',
        'Dupliquer',
        'Supprimer…',
      ]);
    },
  );

  it('deletes the event once confirmed, then closes', async () => {
    ask.mockReturnValue(of(true));
    api.deleteEvent.mockReturnValue(of({ message: '', code: 'planning.event.deleted' }));
    const { fixture, openMenu, toast } = await render();

    (await openMenu())[2].click();
    await fixture.whenStable();

    expect(ask).toHaveBeenCalledWith(expect.objectContaining({ params: { title: 'Judo' } }));
    expect(api.deleteEvent).toHaveBeenCalledWith('p1', 'e1');
    expect(toast.toasts()).toMatchObject([{ key: 'api.planning.event.deleted' }]);
    expect(dialogRef.close).toHaveBeenCalled();
  });

  it('keeps the event when the user cancels', async () => {
    ask.mockReturnValue(of(false));
    const { fixture, openMenu } = await render();

    (await openMenu())[2].click();
    await fixture.whenStable();

    expect(api.deleteEvent).not.toHaveBeenCalled();
    expect(dialogRef.close).not.toHaveBeenCalled();
  });

  it('stays open with the API error when the deletion fails', async () => {
    ask.mockReturnValue(of(true));
    api.deleteEvent.mockReturnValue(
      throwError(
        () => new HttpErrorResponse({ status: 404, error: { code: 'planning.event.not_found' } }),
      ),
    );
    const { fixture, openMenu, toast } = await render();

    (await openMenu())[2].click();
    await fixture.whenStable();

    expect(toast.toasts().map((item) => item.key)).toEqual(['api.planning.event.not_found']);
    expect(dialogRef.close).not.toHaveBeenCalled();
  });

  describe('deletion of a series (spec 6.2)', () => {
    async function deleteFrom(query: Record<string, string>) {
      const { fixture, openMenu, toast } = await render('e4', query);
      const items = await openMenu();
      items[items.length - 1].click();
      await fixture.whenStable();
      return toast;
    }

    it('offers this day or the series for a block of the series', async () => {
      choose.mockReturnValue(of(null));

      await deleteFrom({ day: '3' });

      expect(choose).toHaveBeenCalledWith({
        title: 'eventDetail.deleteConfirm.title',
        message: 'eventDetail.deleteSeries.message',
        other: 'eventDetail.deleteSeries.day',
        confirm: 'eventDetail.deleteSeries.series',
        params: { title: 'Natation', day: 'mercredi' },
      });
      expect(api.updateEvent).not.toHaveBeenCalled();
      expect(api.deleteEvent).not.toHaveBeenCalled();
      expect(dialogRef.close).not.toHaveBeenCalled();
    });

    it('removes the day from the series', async () => {
      choose.mockReturnValue(of('other'));
      api.updateEvent.mockReturnValue(of({ id: 'e4' }));

      const toast = await deleteFrom({ day: '3' });

      expect(api.updateEvent).toHaveBeenCalledWith('p1', 'e4', { days: [1, 5] });
      expect(api.deleteEvent).not.toHaveBeenCalled();
      expect(toast.toasts()).toMatchObject([{ key: 'eventDetail.dayDeleted' }]);
      expect(dialogRef.close).toHaveBeenCalled();
    });

    it('deletes the whole series', async () => {
      choose.mockReturnValue(of('confirm'));
      api.deleteEvent.mockReturnValue(of({ message: '', code: 'planning.event.deleted' }));

      const toast = await deleteFrom({ day: '3' });

      expect(api.deleteEvent).toHaveBeenCalledWith('p1', 'e4');
      expect(toast.toasts()).toMatchObject([{ key: 'api.planning.event.deleted' }]);
      expect(dialogRef.close).toHaveBeenCalled();
    });

    it('deletes the whole series only without its clicked day', async () => {
      ask.mockReturnValue(of(true));
      api.deleteEvent.mockReturnValue(of({ message: '', code: 'planning.event.deleted' }));

      await deleteFrom({});

      expect(choose).not.toHaveBeenCalled();
      expect(ask).toHaveBeenCalledWith(
        expect.objectContaining({
          message: 'eventDetail.deleteSeries.messageAll',
          confirm: 'eventDetail.deleteSeries.series',
        }),
      );
      expect(api.deleteEvent).toHaveBeenCalledWith('p1', 'e4');
    });
  });
});
