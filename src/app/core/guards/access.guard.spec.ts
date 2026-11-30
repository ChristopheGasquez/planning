import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  provideRouter,
  RouterStateSnapshot,
  UrlTree,
} from '@angular/router';

import { MeResponse } from '../models/me.model';
import { AuthService } from '../services/auth.service';
import { accessGuard } from './access.guard';

function run(user: Partial<MeResponse> | null): boolean | UrlTree {
  TestBed.configureTestingModule({
    providers: [provideRouter([]), { provide: AuthService, useValue: { currentUser: () => user } }],
  });
  return TestBed.runInInjectionContext(() =>
    accessGuard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot),
  ) as boolean | UrlTree;
}

describe('accessGuard', () => {
  it('lets a user with realm:planning in', () => {
    expect(run({ permissions: ['realm:profile', 'realm:planning'] })).toBe(true);
  });

  it('sends a user without it to /access-denied', () => {
    expect(String(run({ permissions: ['realm:profile'] }))).toBe('/access-denied');
  });

  it('sends to /access-denied when no user is loaded', () => {
    expect(String(run(null))).toBe('/access-denied');
  });
});
