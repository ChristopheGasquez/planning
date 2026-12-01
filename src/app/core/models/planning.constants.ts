// Mirrors PlanningConstants (<apiUrl>/docs/constants-json): update both together
export const PLANNING_LIMITS = {
  maxPlanningsPerUser: 50,
  maxCategoriesPerPlanning: 20,
  maxEventsPerPlanning: 250,
  colorMin: 1,
  colorMax: 10,
  dayMin: 1,
  dayMax: 7,
  minutesPerDay: 1440,
  nameMaxLength: 100,
  categoryNameMaxLength: 50,
  eventTitleMaxLength: 100,
  eventLocationMaxLength: 200,
  eventDescriptionMaxLength: 2000,
} as const;
