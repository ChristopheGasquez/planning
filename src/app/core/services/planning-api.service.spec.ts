import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { CreatePlanningRequest, EventDraft, PlanningDraft } from '../models/planning.model';
import { AppConfigService } from './app-config.service';
import { PlanningApiService } from './planning-api.service';

const API = 'https://api.test';

describe('PlanningApiService', () => {
  let service: PlanningApiService;
  let http: HttpTestingController;

  const draft: PlanningDraft = {
    name: 'Planning Lucas',
    firstDay: 1,
    dayCount: 5,
    startMinute: 480,
    endMinute: 1080,
    categories: [
      { id: 'cat-1', name: 'École', color: 3 },
      { name: 'Sport', color: 1 },
    ],
  };
  const eventDraft: EventDraft = {
    days: [1],
    startMinute: 510,
    endMinute: 990,
    title: 'École',
    categoryId: 'cat-1',
    location: null,
    description: null,
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AppConfigService, useValue: { apiUrl: API } },
      ],
    });
    service = TestBed.inject(PlanningApiService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  function expectCall(method: string, url: string, body: unknown, response: object) {
    const request = http.expectOne((req) => req.urlWithParams === url);
    expect(request.request.method).toBe(method);
    expect(request.request.body).toEqual(body);
    request.flush(response);
  }

  it('lists every planning in one page and returns the data', () => {
    const plannings = [{ id: 'p2' }, { id: 'p1' }];
    const result = vi.fn();
    service.list().subscribe(result);

    expectCall('GET', `${API}/plannings?limit=50`, null, { data: plannings, meta: {} });

    expect(result).toHaveBeenCalledWith(plannings);
  });

  it('gets a planning', () => {
    const result = vi.fn();
    service.get('p1').subscribe(result);

    expectCall('GET', `${API}/plannings/p1`, null, { id: 'p1' });

    expect(result).toHaveBeenCalledWith({ id: 'p1' });
  });

  it('creates a planning', () => {
    const request: CreatePlanningRequest = {
      ...draft,
      categories: [{ name: 'École', color: 3 }],
      events: [
        {
          days: [1],
          startMinute: 510,
          endMinute: 990,
          title: 'École',
          categoryIndex: 0,
          location: null,
          description: null,
        },
      ],
    };
    const result = vi.fn();
    service.create(request).subscribe(result);

    expectCall('POST', `${API}/plannings`, request, { id: 'p3' });

    expect(result).toHaveBeenCalledWith({ id: 'p3' });
  });

  it('updates a planning with the draft', () => {
    const result = vi.fn();
    service.update('p1', draft).subscribe(result);

    expectCall('PUT', `${API}/plannings/p1`, draft, { id: 'p1' });

    expect(result).toHaveBeenCalledWith({ id: 'p1' });
  });

  it('deletes a planning', () => {
    const message = { message: 'Deleted', code: 'planning.deleted' };
    const result = vi.fn();
    service.delete('p1').subscribe(result);

    expectCall('DELETE', `${API}/plannings/p1`, null, message);

    expect(result).toHaveBeenCalledWith(message);
  });

  it('clears the events of a planning', () => {
    const message = { message: 'Cleared', code: 'planning.cleared', params: { count: 4 } };
    const result = vi.fn();
    service.clear('p1').subscribe(result);

    expectCall('DELETE', `${API}/plannings/p1/events`, null, message);

    expect(result).toHaveBeenCalledWith(message);
  });

  it('creates an event', () => {
    const result = vi.fn();
    service.createEvent('p1', eventDraft).subscribe(result);

    expectCall('POST', `${API}/plannings/p1/events`, eventDraft, { id: 'e1' });

    expect(result).toHaveBeenCalledWith({ id: 'e1' });
  });

  it('sends only the changed fields of an event', () => {
    const result = vi.fn();
    service
      .updateEvent('p1', 'e1', { days: [2], startMinute: 525, endMinute: 1005 })
      .subscribe(result);

    expectCall(
      'PATCH',
      `${API}/plannings/p1/events/e1`,
      { days: [2], startMinute: 525, endMinute: 1005 },
      { id: 'e1' },
    );

    expect(result).toHaveBeenCalledWith({ id: 'e1' });
  });

  it('detaches a day from a series', () => {
    const event = {
      days: [4],
      startMinute: 840,
      endMinute: 900,
      title: 'Judo',
      categoryId: null,
      location: null,
      description: null,
    };
    const response = { series: { id: 'e1' }, event: { id: 'e2' } };
    const result = vi.fn();
    service.detachEvent('p1', 'e1', { day: 3, event }).subscribe(result);

    expectCall('POST', `${API}/plannings/p1/events/e1/detach`, { day: 3, event }, response);

    expect(result).toHaveBeenCalledWith(response);
  });

  it('deletes an event', () => {
    const message = { message: 'Deleted', code: 'planning.event.deleted' };
    const result = vi.fn();
    service.deleteEvent('p1', 'e1').subscribe(result);

    expectCall('DELETE', `${API}/plannings/p1/events/e1`, null, message);

    expect(result).toHaveBeenCalledWith(message);
  });
});
