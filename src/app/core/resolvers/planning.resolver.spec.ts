import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  convertToParamMap,
  RedirectCommand,
  RouterStateSnapshot,
} from '@angular/router';
import { firstValueFrom, Observable, of, throwError } from 'rxjs';

import { PlanningApiService } from '../services/planning-api.service';
import { ToastService } from '../services/toast.service';
import { planningResolver } from './planning.resolver';

describe('planningResolver', () => {
  const get = vi.fn();

  function resolve(params: Record<string, string> = {}, query: Record<string, string> = {}) {
    TestBed.configureTestingModule({
      providers: [{ provide: PlanningApiService, useValue: { get } }],
    });
    const route = {
      paramMap: convertToParamMap({ id: 'p1', ...params }),
      queryParamMap: convertToParamMap(query),
    } as ActivatedRouteSnapshot;
    return firstValueFrom(
      TestBed.runInInjectionContext(
        () => planningResolver(route, {} as RouterStateSnapshot) as Observable<unknown>,
      ),
    );
  }

  afterEach(() => vi.resetAllMocks());

  it('loads the planning of the route', async () => {
    get.mockReturnValue(of({ id: 'p1' }));

    expect(await resolve()).toEqual({ id: 'p1' });
    expect(get).toHaveBeenCalledWith('p1');
  });

  it('stays on the list with a toast when the planning cannot be loaded', async () => {
    get.mockReturnValue(
      throwError(
        () => new HttpErrorResponse({ status: 404, error: { code: 'planning.not_found' } }),
      ),
    );

    const result = await resolve();

    expect(result).toBeInstanceOf(RedirectCommand);
    expect((result as RedirectCommand).redirectTo.toString()).toBe('/');
    expect(TestBed.inject(ToastService).toasts()).toMatchObject([
      { key: 'api.planning.not_found' },
    ]);
  });

  it.each<{ url: string; params: Record<string, string>; query: Record<string, string> }>([
    { url: 'an event', params: { eventId: 'e1' }, query: {} },
    { url: 'a copied event', params: {}, query: { from: 'e1' } },
  ])('loads the planning with $url of the URL', async ({ params, query }) => {
    get.mockReturnValue(of({ id: 'p1', events: [{ id: 'e1' }] }));

    expect(await resolve(params, query)).toEqual({ id: 'p1', events: [{ id: 'e1' }] });
  });

  it.each<{ url: string; params: Record<string, string>; query: Record<string, string> }>([
    { url: 'an event', params: { eventId: 'gone' }, query: {} },
    { url: 'a copied event', params: {}, query: { from: 'gone' } },
  ])('goes back to the grid when $url no longer exists', async ({ params, query }) => {
    get.mockReturnValue(of({ id: 'p1', events: [{ id: 'e1' }] }));

    const result = await resolve(params, query);

    expect((result as RedirectCommand).redirectTo.toString()).toBe('/plannings/p1');
    expect(TestBed.inject(ToastService).toasts()).toMatchObject([
      { key: 'api.planning.event.not_found' },
    ]);
  });
});
