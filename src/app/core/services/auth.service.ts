import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, of, throwError } from 'rxjs';
import { catchError, finalize, map, share, tap } from 'rxjs/operators';

import { MeResponse } from '../models/me.model';
import { AppConfigService } from './app-config.service';

@Injectable({ providedIn: 'root' })
export class AuthService {
  readonly #http = inject(HttpClient);
  readonly #config = inject(AppConfigService);
  readonly #router = inject(Router);

  // Refresh in progress, shared by every request waiting for it (success or failure)
  #refresh$: Observable<void> | null = null;

  readonly currentUser = signal<MeResponse | null>(null);
  readonly isAuthenticated = computed(() => this.currentUser() !== null);
  /** Refresh token replayed (auth.refresh.token_reused): the welcome page explains it. */
  readonly sessionInterrupted = signal(false);
  // Known signed out: the guard of the /welcome redirect does not ask the API again
  #signedOut = false;

  // A 401 on /auth/me goes through the interceptor's refresh before failing here
  checkSession(): Observable<boolean> {
    if (this.currentUser()) {
      return of(true);
    }
    if (this.#signedOut) {
      return of(false);
    }
    return this.#http.get<MeResponse>(`${this.#config.apiUrl}/auth/me`).pipe(
      tap((me) => this.currentUser.set(me)),
      map(() => true),
      catchError(() => {
        this.#signedOut = true;
        return of(false);
      }),
    );
  }

  refreshSession(): Observable<void> {
    if (this.#refresh$) {
      return this.#refresh$;
    }

    this.#refresh$ = this.#http.post<unknown>(`${this.#config.apiUrl}/auth/refresh`, {}).pipe(
      map(() => undefined),
      catchError((error: unknown) => {
        // Throttle, network or server errors keep the session: only a rejected refresh token ends it
        if (error instanceof HttpErrorResponse && error.status === 401) {
          this.currentUser.set(null);
          this.#signedOut = true;
          this.sessionInterrupted.set(error.error?.code === 'auth.refresh.token_reused');
        }
        return throwError(() => error);
      }),
      finalize(() => (this.#refresh$ = null)),
      share(),
    );
    return this.#refresh$;
  }

  // The API response clears the cookies: leaving before it would keep the session alive
  logout(): Observable<void> {
    return this.#http.post<unknown>(`${this.#config.apiUrl}/auth/logout`, null).pipe(
      tap(() => {
        this.currentUser.set(null);
        this.#signedOut = true;
        this.#router.navigate(['/welcome']);
      }),
      map(() => undefined),
    );
  }

  get loginUrl(): string {
    const returnUrl = encodeURIComponent(`${window.location.origin}/`);
    return `${this.#config.adminUrl}/auth/login?returnUrl=${returnUrl}`;
  }

  // Registration lands on the admin apps page: no returnUrl
  get registerUrl(): string {
    return `${this.#config.adminUrl}/auth/register`;
  }

  get profileUrl(): string {
    return `${this.#config.adminUrl}/me`;
  }

  // The admin root redirects to its home page: its routes can change, this link does not
  get adminHomeUrl(): string {
    return `${this.#config.adminUrl}/`;
  }
}
