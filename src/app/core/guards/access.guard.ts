import { inject } from '@angular/core';
import { CanActivateChildFn, Router } from '@angular/router';

import { AuthService } from '../services/auth.service';

/** The app needs `realm:planning` (role USER); without it, the access denied page. */
export const accessGuard: CanActivateChildFn = () => {
  const permissions = inject(AuthService).currentUser()?.permissions ?? [];
  return permissions.includes('realm:planning') || inject(Router).createUrlTree(['/access-denied']);
};
