import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, switchMap, throwError } from 'rxjs';

import { AppConfigService } from '../services/app-config.service';
import { AuthService } from '../services/auth.service';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const apiUrl = inject(AppConfigService).apiUrl;
  // Only API requests carry the session cookies (config and i18n are served by the front);
  // apiUrl is empty until config.json is loaded and would match every URL
  if (!apiUrl || !req.url.startsWith(apiUrl)) {
    return next(req);
  }

  const authService = inject(AuthService);
  const router = inject(Router);
  const apiReq = req.clone({ withCredentials: true });

  return next(apiReq).pipe(
    catchError((error: unknown) => {
      // Permission removed during the session: the caller still gets the error
      if (
        error instanceof HttpErrorResponse &&
        error.status === 403 &&
        error.error?.code === 'auth.permission.denied'
      ) {
        router.navigate(['/access-denied']);
        return throwError(() => error);
      }
      // Business 401s carry a code; only an expired or missing access token answers 401 without one
      if (
        !(error instanceof HttpErrorResponse) ||
        error.status !== 401 ||
        error.error?.code ||
        req.url.endsWith('/auth/refresh')
      ) {
        return throwError(() => error);
      }

      // Startup check (/auth/me while signed out): the guard handles the redirect
      const wasAuthenticated = authService.isAuthenticated();
      return authService.refreshSession().pipe(
        switchMap(() => next(apiReq)),
        catchError((refreshError: unknown) => {
          if (wasAuthenticated && !authService.isAuthenticated()) {
            router.navigate(['/welcome']);
          }
          return throwError(() => refreshError);
        }),
      );
    }),
  );
};
