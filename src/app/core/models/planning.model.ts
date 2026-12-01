// Shapes of the planning API (Swagger <apiUrl>/docs/planning-json)

// Tint slot of the theme palette, never a color code
export type CategoryColor = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;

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
  days: number[]; // ISO days, sorted: an event of several days is a series
  title: string;
  categoryId: string | null; // null = "Non définie"
  location: string | null;
  description: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Planning extends PlanningSummary {
  categories: PlanningCategory[];
  events: PlanningEvent[];
}

// Planning form value = PUT /plannings/:id body; a category without id is created
export interface CategoryDraft {
  id?: string;
  name: string;
  color: CategoryColor;
}

export interface PlanningDraft extends TimeRange {
  name: string;
  firstDay: number;
  dayCount: number;
  categories: CategoryDraft[];
}

// Event sent with POST /plannings: its category is an index in the request categories
export interface InitialEvent extends TimeRange {
  days: number[];
  title: string;
  categoryIndex: number | null;
  location: string | null;
  description: string | null;
}

export interface CreatePlanningRequest extends Omit<PlanningDraft, 'categories'> {
  categories: Omit<CategoryDraft, 'id'>[];
  events?: InitialEvent[];
}

// GET /plannings envelope
export interface PaginatedResponse<T> {
  data: T[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    sortBy: string;
    sortOrder: string;
  };
}

// POST /plannings/:id/events/:eventId/detach: `day` leaves the series, `event` is created
export interface DetachRequest {
  day: number;
  event: EventDraft;
}

export interface DetachResponse {
  series: PlanningEvent;
  event: PlanningEvent;
}

// POST /plannings/:id/events body; PATCH takes any subset
export interface EventDraft extends TimeRange {
  days: number[];
  title: string;
  categoryId: string | null;
  location: string | null;
  description: string | null;
}
