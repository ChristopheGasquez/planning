import {
  CreatePlanningRequest,
  Planning,
  PlanningCategory,
  PlanningDraft,
  PlanningEvent,
} from '../models/planning.model';
import { planningDays } from './days';

export interface ShortenedEvent {
  event: PlanningEvent;
  startMinute: number;
  endMinute: number;
}

/** What saving the draft removes or cuts (spec 3.1, 3.2, 4.5): the content of the save alert. */
export interface StructureImpacts {
  removedDays: number[];
  removedByDays: PlanningEvent[];
  removedByRange: PlanningEvent[];
  shortened: ShortenedEvent[];
  removedCategories: PlanningCategory[];
}

export function structureImpacts(planning: Planning, draft: PlanningDraft): StructureImpacts {
  const days = planningDays(draft.firstDay, draft.dayCount);
  const keptCategoryIds = new Set(draft.categories.map((category) => category.id));
  const impacts: StructureImpacts = {
    removedDays: planningDays(planning.firstDay, planning.dayCount).filter(
      (day) => !days.includes(day),
    ),
    removedByDays: [],
    removedByRange: [],
    shortened: [],
    removedCategories: planning.categories.filter((category) => !keptCategoryIds.has(category.id)),
  };

  for (const event of planning.events) {
    // An event of a removed day is listed once, with its day
    if (!days.includes(event.day)) {
      impacts.removedByDays.push(event);
    } else if (event.endMinute <= draft.startMinute || event.startMinute >= draft.endMinute) {
      impacts.removedByRange.push(event);
    } else if (event.startMinute < draft.startMinute || event.endMinute > draft.endMinute) {
      impacts.shortened.push({
        event,
        startMinute: Math.max(event.startMinute, draft.startMinute),
        endMinute: Math.min(event.endMinute, draft.endMinute),
      });
    }
  }
  return impacts;
}

/** True when saving would remove or cut an event, or remove a category: the alert is needed. */
export function hasImpacts(impacts: StructureImpacts): boolean {
  return (
    impacts.removedByDays.length +
      impacts.removedByRange.length +
      impacts.shortened.length +
      impacts.removedCategories.length >
    0
  );
}

/** POST /plannings body without events: categories are created, so they carry no id. */
export function createRequest(draft: PlanningDraft): CreatePlanningRequest {
  const { categories, ...structure } = draft;
  return { ...structure, categories: categories.map(({ name, color }) => ({ name, color })) };
}

/**
 * POST /plannings body for a copy (spec 2.3, 2.6): the back has no duplication logic, so the copy
 * applies the save rules itself; events of a removed category become "Non définie".
 */
export function copyRequest(
  planning: Planning,
  draft: PlanningDraft,
  withEvents: boolean,
): CreatePlanningRequest {
  const request = createRequest(draft);
  if (!withEvents) {
    return request;
  }

  const impacts = structureImpacts(planning, draft);
  const removed = new Set([...impacts.removedByDays, ...impacts.removedByRange]);
  const shortened = new Map(impacts.shortened.map((cut) => [cut.event, cut]));
  const events = planning.events
    .filter((event) => !removed.has(event))
    .map((event) => {
      const times = shortened.get(event) ?? event;
      const categoryIndex = draft.categories.findIndex(
        (category) => category.id === event.categoryId,
      );
      return {
        day: event.day,
        startMinute: times.startMinute,
        endMinute: times.endMinute,
        title: event.title,
        categoryIndex: categoryIndex === -1 ? null : categoryIndex,
        location: event.location,
        description: event.description,
      };
    });
  return { ...request, events };
}
