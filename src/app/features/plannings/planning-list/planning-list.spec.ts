import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { of, throwError } from 'rxjs';

import { PlanningSummary } from '../../../core/models/planning.model';
import { ConfirmService } from '../../../core/services/confirm.service';
import { PlanningApiService } from '../../../core/services/planning-api.service';
import { ToastService } from '../../../core/services/toast.service';
import { PlanningList } from './planning-list';

function summary(id: string, name: string, startMinute: number, endMinute: number) {
  return {
    id,
    name,
    firstDay: 1,
    dayCount: 5,
    startMinute,
    endMinute,
    createdAt: '',
    updatedAt: '',
  } satisfies PlanningSummary;
}

const emma = summary('p2', 'Planning Emma', 480, 1080);
const pro = summary('p1', 'Planning professionnel', 450, 1140);

describe('PlanningList', () => {
  const api = { list: vi.fn(), clear: vi.fn(), delete: vi.fn() };
  const ask = vi.fn();

  async function render() {
    await TestBed.configureTestingModule({
      imports: [
        PlanningList,
        TranslocoTestingModule.forRoot({
          langs: {
            fr: {
              plannings: {
                title: 'Mes plannings',
                new: 'Nouveau planning',
                actions: 'Actions pour {{ name }}',
                empty: {
                  title: 'Vous n’avez pas encore de planning',
                  create: 'Créer mon premier planning',
                },
                loadError: 'Impossible de charger vos plannings.',
                retry: 'Réessayer',
              },
            },
          },
          translocoConfig: { availableLangs: ['fr'], defaultLang: 'fr' },
        }),
      ],
      providers: [
        provideRouter([]),
        { provide: PlanningApiService, useValue: api },
        { provide: ConfirmService, useValue: { ask } },
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(PlanningList);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;

    // The actions menu is rendered in the CDK overlay
    async function openMenu(index: number) {
      element.querySelectorAll<HTMLButtonElement>('.planning-card__actions')[index].click();
      await fixture.whenStable();
      const menu = document.querySelector<HTMLElement>('.menu')!;
      const [clear, remove] = [...menu.querySelectorAll<HTMLButtonElement>('button.menu__item')];
      return { links: [...menu.querySelectorAll<HTMLAnchorElement>('a')], clear, remove };
    }

    return { fixture, element, openMenu, toast: TestBed.inject(ToastService) };
  }

  beforeEach(() => api.list.mockReturnValue(of([emma, pro])));

  afterEach(() => vi.resetAllMocks());

  it('lists the plannings with their time range', async () => {
    const { element } = await render();

    const cards = [...element.querySelectorAll<HTMLAnchorElement>('.planning-card__link')];
    expect(cards.map((card) => card.textContent?.replace(/\s+/g, ' ').trim())).toEqual([
      'Planning Emma 8 h – 18 h',
      'Planning professionnel 7 h 30 – 19 h',
    ]);
    expect(cards[0].getAttribute('href')).toBe('/plannings/p2');
    expect(element.querySelector('.planning-list__head a')?.getAttribute('href')).toBe('/new');
    expect(element.querySelector('.planning-card__actions')?.getAttribute('aria-label')).toBe(
      'Actions pour Planning Emma',
    );
  });

  it('shows the empty screen without the new planning button', async () => {
    api.list.mockReturnValue(of([]));
    const { element } = await render();

    expect(element.querySelector('.planning-list__empty')?.textContent).toContain(
      'Vous n’avez pas encore de planning',
    );
    expect(element.querySelector('.planning-list__empty a')?.getAttribute('href')).toBe('/new');
    expect(element.querySelector('.planning-list__head a')).toBeNull();
  });

  it('shows a load error and retries', async () => {
    api.list.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 0 })));
    const { fixture, element } = await render();

    expect(element.querySelector('[role="alert"]')?.textContent).toContain(
      'Impossible de charger vos plannings.',
    );

    api.list.mockReturnValue(of([emma]));
    element.querySelector<HTMLButtonElement>('.planning-list__error button')!.click();
    await fixture.whenStable();

    expect(element.querySelectorAll('.planning-card')).toHaveLength(1);
  });

  it('links the menu to the edit and duplicate forms', async () => {
    const { openMenu } = await render();

    const { links } = await openMenu(0);

    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/p2/edit',
      '/p2/duplicate?events=true',
      '/p2/duplicate',
    ]);
  });

  it('clears a planning once confirmed', async () => {
    ask.mockReturnValue(of(true));
    api.clear.mockReturnValue(of({ message: '', code: 'planning.cleared', params: { count: 3 } }));
    const { fixture, openMenu, toast } = await render();

    (await openMenu(0)).clear.click();
    await fixture.whenStable();

    expect(ask).toHaveBeenCalledWith(
      expect.objectContaining({ params: { name: 'Planning Emma' } }),
    );
    expect(api.clear).toHaveBeenCalledWith('p2');
    expect(toast.toasts()).toMatchObject([{ key: 'api.planning.cleared', params: { count: 3 } }]);
  });

  it('does nothing when the user cancels', async () => {
    ask.mockReturnValue(of(false));
    const { fixture, openMenu } = await render();

    (await openMenu(0)).clear.click();
    await fixture.whenStable();
    (await openMenu(0)).remove.click();
    await fixture.whenStable();

    expect(api.clear).not.toHaveBeenCalled();
    expect(api.delete).not.toHaveBeenCalled();
  });

  it('deletes a planning once confirmed and reloads the list', async () => {
    ask.mockReturnValue(of(true));
    api.delete.mockReturnValue(of({ message: '', code: 'planning.deleted' }));
    const { fixture, element, openMenu, toast } = await render();

    api.list.mockReturnValue(of([pro]));
    (await openMenu(0)).remove.click();
    await fixture.whenStable();

    expect(api.delete).toHaveBeenCalledWith('p2');
    expect(toast.toasts()).toMatchObject([{ key: 'api.planning.deleted' }]);
    expect(element.querySelectorAll('.planning-card')).toHaveLength(1);
  });

  it('shows the API error when an action fails', async () => {
    ask.mockReturnValue(of(true));
    api.delete.mockReturnValue(
      throwError(
        () => new HttpErrorResponse({ status: 404, error: { code: 'planning.not_found' } }),
      ),
    );
    api.clear.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 0 })));
    const { fixture, openMenu, toast } = await render();

    (await openMenu(0)).remove.click();
    await fixture.whenStable();
    (await openMenu(0)).clear.click();
    await fixture.whenStable();

    expect(toast.toasts().map((item) => item.key)).toEqual([
      'api.planning.not_found',
      'api.network',
    ]);
  });
});
