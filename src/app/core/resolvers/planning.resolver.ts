import { inject } from '@angular/core';
import { RedirectCommand, ResolveFn, Router } from '@angular/router';
import { of } from 'rxjs';
import { catchError, map } from 'rxjs/operators';

import { Planning } from '../models/planning.model';
import { PlanningApiService } from '../services/planning-api.service';
import { ToastService } from '../services/toast.service';

/**
 * Loads the planning before its page or dialog opens; on error, back to the list. An event of the
 * URL (`:eventId`, or `?from=` for a copy) that no longer exists goes back to the grid.
 */
export const planningResolver: ResolveFn<Planning> = (route) => {
  const router = inject(Router);
  const toast = inject(ToastService);
  const eventId = route.paramMap.get('eventId') ?? route.queryParamMap.get('from');
  return inject(PlanningApiService)
    .get(route.paramMap.get('id')!)
    .pipe(
      map((planning) => {
        if (!eventId || planning.events.some((event) => event.id === eventId)) {
          return planning;
        }
        toast.show('api.planning.event.not_found');
        return new RedirectCommand(router.createUrlTree(['/plannings', planning.id]));
      }),
      catchError((error: unknown) => {
        toast.error(error);
        return of(new RedirectCommand(router.parseUrl('/')));
      }),
    );
};
