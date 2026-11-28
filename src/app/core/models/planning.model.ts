// Shapes of the planning API (Swagger <apiUrl>/docs/planning-json)

// Tint slot of the theme palette, never a color code
export type CategoryColor = 1 | 2 | 3 | 4 | 5;

export interface TimeRange {
  startMinute: number;
  endMinute: number;
}

export interface PlanningSummary extends TimeRange {
  id: string;
  name: string;
  firstDay: number; // ISO day, 1 = Monday
  dayCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface PlanningCategory {
  id: string;
  name: string;
  color: CategoryColor;
  position: number;
}

export interface PlanningEvent extends TimeRange {
  id: string;
  day: number; // ISO day
  title: string;
  categoryId: string | null; // null = "Non défini"
  location: string | null;
  description: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Planning extends PlanningSummary {
  categories: PlanningCategory[];
  events: PlanningEvent[];
}
