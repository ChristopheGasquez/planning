import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

import { ApiMessage } from '../models/api-error.model';
import { PLANNING_LIMITS } from '../models/planning.constants';
import {
  CreatePlanningRequest,
  DetachRequest,
  DetachResponse,
  EventDraft,
  PaginatedResponse,
  Planning,
  PlanningDraft,
  PlanningEvent,
  PlanningSummary,
} from '../models/planning.model';
import { AppConfigService } from './app-config.service';

@Injectable({ providedIn: 'root' })
export class PlanningApiService {
  readonly #http = inject(HttpClient);
  readonly #config = inject(AppConfigService);

  get #baseUrl(): string {
    return `${this.#config.apiUrl}/plannings`;
  }

  /** Every planning, newest first (API default sort); the per-user limit fits in one page. */
  list(): Observable<PlanningSummary[]> {
    return this.#http
      .get<PaginatedResponse<PlanningSummary>>(this.#baseUrl, {
        params: { limit: PLANNING_LIMITS.maxPlanningsPerUser },
      })
      .pipe(map((response) => response.data));
  }

  get(id: string): Observable<Planning> {
    return this.#http.get<Planning>(`${this.#baseUrl}/${id}`);
  }

  create(request: CreatePlanningRequest): Observable<Planning> {
    return this.#http.post<Planning>(this.#baseUrl, request);
  }

  /** The back removes or cuts the events left outside the new days or range. */
  update(id: string, draft: PlanningDraft): Observable<Planning> {
    return this.#http.put<Planning>(`${this.#baseUrl}/${id}`, draft);
  }

  delete(id: string): Observable<ApiMessage> {
    return this.#http.delete<ApiMessage>(`${this.#baseUrl}/${id}`);
  }

  /** Deletes every event, keeps the structure; `params.count` gives the number deleted. */
  clear(id: string): Observable<ApiMessage> {
    return this.#http.delete<ApiMessage>(`${this.#baseUrl}/${id}/events`);
  }

  createEvent(planningId: string, draft: EventDraft): Observable<PlanningEvent> {
    return this.#http.post<PlanningEvent>(`${this.#baseUrl}/${planningId}/events`, draft);
  }

  updateEvent(
    planningId: string,
    eventId: string,
    changes: Partial<EventDraft>,
  ): Observable<PlanningEvent> {
    return this.#http.patch<PlanningEvent>(
      `${this.#baseUrl}/${planningId}/events/${eventId}`,
      changes,
    );
  }

  /** Removes `day` from the series and creates `event`, in one transaction. */
  detachEvent(
    planningId: string,
    eventId: string,
    body: DetachRequest,
  ): Observable<DetachResponse> {
    return this.#http.post<DetachResponse>(
      `${this.#baseUrl}/${planningId}/events/${eventId}/detach`,
      body,
    );
  }

  deleteEvent(planningId: string, eventId: string): Observable<ApiMessage> {
    return this.#http.delete<ApiMessage>(`${this.#baseUrl}/${planningId}/events/${eventId}`);
  }
}
