import {
  CreatePlanningRequest,
  Planning,
  PlanningCategory,
  PlanningDraft,
  PlanningEvent,
} from '../models/planning.model';
import { planningDays } from './days';

/** A block of a removed day: a series keeps its other days. */
export interface RemovedBlock {
  event: PlanningEvent;
  day: number;
}

/** An event cut or removed by the range, on the days it keeps. */
export interface RangedEvent {
  event: PlanningEvent;
  days: number[];
}

export interface ShortenedEvent extends RangedEvent {
  startMinute: number;
  endMinute: number;
}

/** What saving the draft removes or cuts (spec 3.1, 3.2, 4.5): the content of the save alert. */
export interface StructureImpacts {
  removedDays: number[];
  removedByDays: RemovedBlock[];
  removedByRange: RangedEvent[];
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
    // A block of a removed day is listed once, with its day; the range applies to the others
    const kept = keptDays(event, days);
    for (const day of event.days.filter((item) => !kept.includes(item))) {
      impacts.removedByDays.push({ event, day });
    }
    if (!kept.length) {
      continue;
    }
    if (event.endMinute <= draft.startMinute || event.startMinute >= draft.endMinute) {
      impacts.removedByRange.push({ event, days: kept });
    } else if (event.startMinute < draft.startMinute || event.endMinute > draft.endMinute) {
      impacts.shortened.push({
        event,
        days: kept,
        startMinute: Math.max(event.startMinute, draft.startMinute),
        endMinute: Math.min(event.endMinute, draft.endMinute),
      });
    }
  }
  return impacts;
}

/** Days of the event left in the planning: the event is deleted once none is left. */
function keptDays(event: PlanningEvent, days: number[]): number[] {
  return event.days.filter((day) => days.includes(day));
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
  const days = planningDays(draft.firstDay, draft.dayCount);
  const removed = new Set(impacts.removedByRange.map((item) => item.event));
  const shortened = new Map(impacts.shortened.map((cut) => [cut.event, cut]));
  const events = planning.events
    .filter((event) => keptDays(event, days).length && !removed.has(event))
    .map((event) => {
      const times = shortened.get(event) ?? event;
      const categoryIndex = draft.categories.findIndex(
        (category) => category.id === event.categoryId,
      );
      return {
        days: keptDays(event, days),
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
