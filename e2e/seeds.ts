import type { CreatePlanningRequest } from '../src/app/core/models/planning.model';

/** Lucas's week of the user journeys (02-parcours-utilisateur.md): Monday to Friday, 8 to 18. */
export function lucasWeek(): CreatePlanningRequest {
  return {
    name: 'Planning Lucas',
    firstDay: 1,
    dayCount: 5,
    startMinute: 480,
    endMinute: 1080,
    categories: [
      { name: 'École', color: 3 },
      { name: 'Sport', color: 1 },
    ],
    events: [
      {
        title: 'École',
        days: [1, 2, 3, 4],
        startMinute: 510,
        endMinute: 990,
        categoryIndex: 0,
        location: null,
        description: null,
      },
      {
        title: 'Judo',
        days: [3],
        startMinute: 945,
        endMinute: 1020,
        categoryIndex: 1,
        location: 'Gymnase',
        description: null,
      },
      {
        title: 'Goûter chez Mamie',
        days: [5],
        startMinute: 967,
        endMinute: 1027,
        categoryIndex: null,
        location: 'Chez Mamie',
        description: 'Apporter le gâteau',
      },
    ],
  };
}
