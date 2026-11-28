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

  function resolve() {
    TestBed.configureTestingModule({
      providers: [{ provide: PlanningApiService, useValue: { get } }],
    });
    const route = { paramMap: convertToParamMap({ id: 'p1' }) } as ActivatedRouteSnapshot;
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
});
