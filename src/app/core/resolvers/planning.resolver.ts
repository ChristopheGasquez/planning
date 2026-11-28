import { inject } from '@angular/core';
import { RedirectCommand, ResolveFn, Router } from '@angular/router';
import { of } from 'rxjs';
import { catchError } from 'rxjs/operators';

import { Planning } from '../models/planning.model';
import { PlanningApiService } from '../services/planning-api.service';
import { ToastService } from '../services/toast.service';

/** Loads the planning before its form dialog opens; on error, stays on the list. */
export const planningResolver: ResolveFn<Planning> = (route) => {
  const router = inject(Router);
  const toast = inject(ToastService);
  return inject(PlanningApiService)
    .get(route.paramMap.get('id')!)
    .pipe(
      catchError((error: unknown) => {
        toast.error(error);
        return of(new RedirectCommand(router.parseUrl('/')));
      }),
    );
};
