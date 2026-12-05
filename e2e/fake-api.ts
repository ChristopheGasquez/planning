import type { Page, Route } from '@playwright/test';

import type { MeResponse } from '../src/app/core/models/me.model';
import type {
  CreatePlanningRequest,
  DetachRequest,
  EventDraft,
  PaginatedResponse,
  Planning,
  PlanningDraft,
  PlanningEvent,
  PlanningSummary,
} from '../src/app/core/models/planning.model';

export const APP_PORT = 4310;
export const APP_URL = `http://localhost:${APP_PORT}`;
// Never resolved: every request to it is answered by the fake API
export const API_URL = 'http://api.e2e.test';
export const ADMIN_URL = 'http://admin.e2e.test';

// Cross-origin requests with credentials: the browser still checks CORS on a fulfilled route
const CORS = {
  'access-control-allow-origin': APP_URL,
  'access-control-allow-credentials': 'true',
};
const PREFLIGHT = {
  ...CORS,
  'access-control-allow-methods': 'GET, POST, PUT, PATCH, DELETE',
  'access-control-allow-headers': 'content-type',
};

export interface ApiRequest {
  method: string;
  path: string;
  body: unknown;
}

type Reply = [status: number, body: unknown];

/** In-memory linked-me-api: one per test, holds the user and the plannings. */
export class FakeApi {
  /** null: signed out, /auth/me and /auth/refresh answer 401. */
  user: MeResponse | null = {
    id: 'u1',
    email: 'parent@example.test',
    name: 'Parent',
    isEmailChecked: true,
    failedLoginAttempts: 0,
    lockedUntil: null,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    roles: ['USER'],
    permissions: ['realm:planning'],
  };
  /** Expired access token: every request but the refresh answers 401 without code. */
  accessExpired = false;
  readonly plannings: Planning[] = [];
  /** Requests received, preflights excepted, in order. */
  readonly requests: ApiRequest[] = [];
  readonly #failures = new Map<string, Reply>();
  #lastId = 0;

  async install(page: Page): Promise<void> {
    await page.route(`${API_URL}/**`, (route) => this.#handle(route));
  }

  /** Requests received as `METHOD /path`. */
  get calls(): string[] {
    return this.requests.map(({ method, path }) => `${method} ${path}`);
  }

  /** Every later `method path` request answers this error; status 0 is a network failure. */
  fail(method: string, path: string, status: number, body: unknown = {}): void {
    this.#failures.set(`${method} ${path}`, [status, body]);
  }

  /** Stores a planning as POST /plannings does: the starting data of a test. */
  addPlanning(request: CreatePlanningRequest): Planning {
    return this.#create(request);
  }

  /** Body of the last `method path` request received. */
  body(method: string, path: string): unknown {
    return this.requests.filter((r) => r.method === method && r.path === path).at(-1)?.body;
  }

  #handle(route: Route): Promise<void> {
    const request = route.request();
    const method = request.method();
    if (method === 'OPTIONS') {
      return route.fulfill({ status: 204, headers: PREFLIGHT });
    }
    const path = new URL(request.url()).pathname;
    const body = request.postDataJSON();
    this.requests.push({ method, path, body });
    const failure = this.#failures.get(`${method} ${path}`);
    if (failure?.[0] === 0) {
      return route.abort('internetdisconnected');
    }
    const [status, json] = failure ?? this.#reply(method, path, body);
    return route.fulfill({ status, json, headers: CORS });
  }

  #reply(method: string, path: string, body: unknown): Reply {
    const [resource, id, events, eventId, action] = path.split('/').filter(Boolean);
    const route = [method, resource, id && ':id', events, eventId && ':eventId', action]
      .filter(Boolean)
      .join(' ');

    if (this.accessExpired && path !== '/auth/refresh') {
      return [401, { message: 'Unauthorized' }];
    }
    if (resource === 'auth') {
      return this.#auth(method, id);
    }
    if (!this.user) {
      return [401, { message: 'Unauthorized' }];
    }
    switch (route) {
      case 'GET plannings':
        return [200, this.#list()];
      case 'POST plannings':
        return [201, this.#create(body as CreatePlanningRequest)];
      case 'GET plannings :id':
        return this.#withPlanning(id, (planning) => [200, planning]);
      case 'PUT plannings :id':
        return this.#withPlanning(id, (planning) => [
          200,
          this.#update(planning, body as PlanningDraft),
        ]);
      case 'DELETE plannings :id':
        return this.#withPlanning(id, (planning) => {
          this.plannings.splice(this.plannings.indexOf(planning), 1);
          return [200, { message: 'Planning deleted', code: 'planning.deleted' }];
        });
      case 'DELETE plannings :id events':
        return this.#withPlanning(id, (planning) => {
          const count = planning.events.length;
          planning.events = [];
          return [
            200,
            { message: 'Planning cleared', code: 'planning.cleared', params: { count } },
          ];
        });
      case 'POST plannings :id events':
        return this.#withPlanning(id, (planning) => [
          201,
          this.#addEvent(planning, body as EventDraft),
        ]);
      case 'PATCH plannings :id events :eventId':
        return this.#withEvent(id, eventId, (_, event) => [
          200,
          Object.assign(event, body as Partial<EventDraft>, { updatedAt: this.#now() }),
        ]);
      case 'DELETE plannings :id events :eventId':
        return this.#withEvent(id, eventId, (planning, event) => {
          planning.events = planning.events.filter((item) => item !== event);
          return [200, { message: 'Event deleted', code: 'planning.event.deleted' }];
        });
      case 'POST plannings :id events :eventId detach':
        return this.#withEvent(id, eventId, (planning, series) => {
          const { day, event } = body as DetachRequest;
          series.days = series.days.filter((item) => item !== day);
          return [201, { series, event: this.#addEvent(planning, event) }];
        });
    }
    return [501, { message: `Not in the fake API: ${method} ${path}` }];
  }

  #auth(method: string, action: string): Reply {
    switch (`${method} ${action}`) {
      case 'GET me':
        // No code: an expired access token, the app tries a refresh
        return this.user ? [200, this.user] : [401, { message: 'Unauthorized' }];
      case 'POST refresh':
        if (!this.user) {
          return [401, { code: 'auth.refresh.invalid_token' }];
        }
        this.accessExpired = false;
        return [200, {}];
      case 'POST logout':
        this.user = null;
        return [200, {}];
    }
    return [501, { message: `Not in the fake API: ${method} /auth/${action}` }];
  }

  #withPlanning(id: string, reply: (planning: Planning) => Reply): Reply {
    const planning = this.plannings.find((p) => p.id === id);
    return planning ? reply(planning) : [404, { code: 'planning.not_found' }];
  }

  #withEvent(
    id: string,
    eventId: string,
    reply: (planning: Planning, event: PlanningEvent) => Reply,
  ): Reply {
    return this.#withPlanning(id, (planning) => {
      const event = planning.events.find((item) => item.id === eventId);
      return event ? reply(planning, event) : [404, { code: 'planning.event.not_found' }];
    });
  }

  #addEvent(planning: Planning, draft: EventDraft): PlanningEvent {
    const now = this.#now();
    const event = { ...draft, id: this.#id('e'), createdAt: now, updatedAt: now };
    planning.events.push(event);
    return event;
  }

  #list(): PaginatedResponse<PlanningSummary> {
    const data = this.plannings
      .map(({ id, name, firstDay, dayCount, startMinute, endMinute, createdAt, updatedAt }) => ({
        id,
        name,
        firstDay,
        dayCount,
        startMinute,
        endMinute,
        createdAt,
        updatedAt,
      }))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return {
      data,
      meta: {
        page: 1,
        limit: 50,
        total: data.length,
        totalPages: 1,
        sortBy: 'createdAt',
        sortOrder: 'desc',
      },
    };
  }

  #create({ categories, events, ...structure }: CreatePlanningRequest): Planning {
    const now = this.#now();
    const planning: Planning = {
      ...structure,
      id: this.#id('p'),
      createdAt: now,
      updatedAt: now,
      categories: categories.map((category, position) => ({
        ...category,
        id: this.#id('c'),
        position,
      })),
      events: [],
    };
    planning.events = (events ?? []).map(({ categoryIndex, ...event }) => ({
      ...event,
      id: this.#id('e'),
      categoryId: categoryIndex === null ? null : planning.categories[categoryIndex].id,
      createdAt: now,
      updatedAt: now,
    }));
    this.plannings.push(planning);
    return planning;
  }

  // The back rules, simplified: days removed, events cut to the range, categories deleted
  #update(planning: Planning, { categories, ...structure }: PlanningDraft): Planning {
    Object.assign(planning, structure, {
      updatedAt: this.#now(),
      categories: categories.map((category, position) => ({
        ...category,
        id: category.id ?? this.#id('c'),
        position,
      })),
    });
    const days = Array.from(
      { length: planning.dayCount },
      (_, index) => ((planning.firstDay - 1 + index) % 7) + 1,
    );
    const categoryIds = planning.categories.map((category) => category.id);
    planning.events = planning.events.flatMap((event) => {
      const kept = {
        ...event,
        days: event.days.filter((day) => days.includes(day)),
        startMinute: Math.max(event.startMinute, planning.startMinute),
        endMinute: Math.min(event.endMinute, planning.endMinute),
        categoryId: categoryIds.includes(event.categoryId ?? '') ? event.categoryId : null,
      };
      return kept.days.length && kept.endMinute > kept.startMinute ? [kept] : [];
    });
    return planning;
  }

  #id(prefix: string): string {
    return `${prefix}${++this.#lastId}`;
  }

  // One second apart: the newest first order is stable
  #now(): string {
    return new Date(Date.UTC(2026, 0, 1) + this.#lastId * 1000).toISOString();
  }
}
