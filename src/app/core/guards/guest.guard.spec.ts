import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  provideRouter,
  RouterStateSnapshot,
  UrlTree,
} from '@angular/router';
import { Observable, of } from 'rxjs';

import { AuthService } from '../services/auth.service';
import { guestGuard } from './guest.guard';

function run(signedIn: boolean): boolean | UrlTree | undefined {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: AuthService, useValue: { checkSession: () => of(signedIn) } },
    ],
  });
  let result: boolean | UrlTree | undefined;
  const guard$ = TestBed.runInInjectionContext(() =>
    guestGuard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot),
  ) as Observable<boolean | UrlTree>;
  guard$.subscribe((value) => (result = value));
  return result;
}

describe('guestGuard', () => {
  it('lets a signed-out user in', () => {
    expect(run(false)).toBe(true);
  });

  it('sends a signed-in user to the app', () => {
    expect(String(run(true))).toBe('/');
  });
});
