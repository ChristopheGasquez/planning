import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  provideRouter,
  RouterStateSnapshot,
  UrlTree,
} from '@angular/router';
import { Observable, of } from 'rxjs';

import { AuthService } from '../services/auth.service';
import { authGuard } from './auth.guard';

function run(signedIn: boolean): boolean | UrlTree | undefined {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: AuthService, useValue: { checkSession: () => of(signedIn) } },
    ],
  });
  let result: boolean | UrlTree | undefined;
  const guard$ = TestBed.runInInjectionContext(() =>
    authGuard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot),
  ) as Observable<boolean | UrlTree>;
  guard$.subscribe((value) => (result = value));
  return result;
}

describe('authGuard', () => {
  it('lets a signed-in user in', () => {
    expect(run(true)).toBe(true);
  });

  it('sends a signed-out user to /welcome', () => {
    expect(String(run(false))).toBe('/welcome');
  });
});
