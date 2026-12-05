import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { TestBed } from '@angular/core/testing';
import { TranslocoTestingModule } from '@jsverse/transloco';

import { PlanningEvent } from '../../../core/models/planning.model';
import { StructureImpacts } from '../../../core/planning/structure-impacts';
import { SaveAlert } from './save-alert';

const h = (hours: number, minutes = 0) => hours * 60 + minutes;

function event(id: string, title: string, day: number, start: number, end: number) {
  return {
    id,
    days: [day],
    startMinute: start,
    endMinute: end,
    title,
    categoryId: null,
    location: null,
    description: null,
    createdAt: '',
    updatedAt: '',
  } satisfies PlanningEvent;
}

const none: StructureImpacts = {
  removedDays: [],
  removedByDays: [],
  removedByRange: [],
  shortened: [],
  removedCategories: [],
};

// The alert wireframe
const wireframe: StructureImpacts = {
  removedDays: [5],
  removedByDays: [{ event: event('e1', 'Goûter chez Mamie', 5, h(16), h(17)), day: 5 }],
  removedByRange: [{ event: event('e2', 'Atelier dessin', 1, h(17, 15), h(17, 45)), days: [1] }],
  shortened: [
    {
      event: event('e3', 'Judo', 3, h(16, 30), h(17, 30)),
      days: [3],
      startMinute: h(16, 30),
      endMinute: h(17),
    },
  ],
  removedCategories: [{ id: 'c3', name: 'Musique', color: 4, position: 2 }],
};

describe('SaveAlert', () => {
  const close = vi.fn();

  async function render(impacts: StructureImpacts) {
    await TestBed.configureTestingModule({
      imports: [
        SaveAlert,
        TranslocoTestingModule.forRoot({
          langs: {
            fr: {
              common: { cancel: 'Annuler' },
              daysInText: { 1: 'lundi', 3: 'mercredi', 5: 'vendredi' },
              saveAlert: {
                removedDays: 'Jours retirés : {{ days }}',
                reducedRange: 'Plage réduite : {{ start }} – {{ end }}',
                removedCategory: 'Catégorie supprimée',
                removedCategories: 'Catégories supprimées',
                eventRemoved: '{{ title }} ({{ day }}, {{ start }} – {{ end }}), supprimé',
                eventShortened:
                  '{{ title }} ({{ day }}, {{ start }} – {{ end }}), raccourci à {{ newStart }} – {{ newEnd }}',
                deleteCategory: 'Supprimer la catégorie {{ name }} ?',
                confirm: 'Valider',
              },
            },
          },
          // The alert opens from the form, once the translations are loaded
          preloadLangs: true,
          translocoConfig: { availableLangs: ['fr'], defaultLang: 'fr' },
        }),
      ],
      providers: [
        { provide: DialogRef, useValue: { close } },
        {
          provide: DIALOG_DATA,
          useValue: { impacts, draft: { startMinute: h(8), endMinute: h(17) } },
        },
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(SaveAlert);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    const sections = () =>
      [...element.querySelectorAll('.save-alert__section')].map((section) => ({
        title: section.querySelector('h3')?.textContent?.trim(),
        items: [...section.querySelectorAll('li')].map((item) => item.textContent?.trim()),
      }));
    return { element, sections };
  }

  afterEach(() => vi.resetAllMocks());

  // Days in lowercase, mid-sentence (alert wireframe)
  it('lists what the save removes or cuts', async () => {
    const { sections } = await render(wireframe);

    expect(sections()).toEqual([
      {
        title: 'Jours retirés : vendredi',
        items: ['Goûter chez Mamie (vendredi, 16\u00a0h – 17\u00a0h), supprimé'],
      },
      {
        title: 'Plage réduite : 8\u00a0h – 17\u00a0h',
        items: [
          'Judo (mercredi, 16\u00a0h\u00a030 – 17\u00a0h\u00a030), raccourci à 16\u00a0h\u00a030 – 17\u00a0h',
          'Atelier dessin (lundi, 17\u00a0h\u00a015 – 17\u00a0h\u00a045), supprimé',
        ],
      },
      { title: 'Catégorie supprimée', items: ['Supprimer la catégorie Musique ?'] },
    ]);
  });

  it('names the days a series keeps', async () => {
    const series = { ...event('e4', 'École', 1, h(8, 30), h(16, 30)), days: [1, 3, 5] };
    const { sections } = await render({
      ...none,
      removedByDays: [{ event: series, day: 5 }],
      shortened: [{ event: series, days: [1, 3], startMinute: h(8, 30), endMinute: h(16) }],
    });

    expect(sections().map((section) => section.items)).toEqual([
      ['École (vendredi, 8\u00a0h\u00a030 – 16\u00a0h\u00a030), supprimé'],
      [
        'École (lundi, mercredi, 8\u00a0h\u00a030 – 16\u00a0h\u00a030), raccourci à 8\u00a0h\u00a030 – 16\u00a0h',
      ],
    ]);
  });

  it('shows only the sections concerned', async () => {
    const { sections } = await render({
      ...none,
      removedCategories: [
        { id: 'c2', name: 'Sport', color: 1, position: 1 },
        { id: 'c3', name: 'Musique', color: 4, position: 2 },
      ],
    });

    expect(sections()).toEqual([
      {
        title: 'Catégories supprimées',
        items: ['Supprimer la catégorie Sport ?', 'Supprimer la catégorie Musique ?'],
      },
    ]);
  });

  it('answers true on confirm and false on cancel', async () => {
    const { element } = await render(wireframe);
    const [cancel, confirm] = [
      ...element.querySelectorAll<HTMLButtonElement>('.dialog__actions button'),
    ];

    confirm.click();
    cancel.click();

    expect(close.mock.calls).toEqual([[true], [false]]);
  });
});
