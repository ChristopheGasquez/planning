import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';

import { MeResponse } from '../models/me.model';
import { AppConfigService } from './app-config.service';
import { AuthService } from './auth.service';

const API = 'https://api.test';
const me = { id: '1', name: 'Alice', permissions: [] } as unknown as MeResponse;

describe('AuthService', () => {
  let service: AuthService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: AppConfigService, useValue: { apiUrl: API, adminUrl: 'https://admin.test' } },
      ],
    });
    service = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  describe('checkSession', () => {
    it('stores the current user when /auth/me answers', () => {
      let signedIn: boolean | undefined;
      service.checkSession().subscribe((value) => (signedIn = value));
      http.expectOne(`${API}/auth/me`).flush(me);

      expect(signedIn).toBe(true);
      expect(service.currentUser()).toEqual(me);
      expect(service.isAuthenticated()).toBe(true);
    });

    it('does not call the API again once signed in', () => {
      service.currentUser.set(me);
      let signedIn: boolean | undefined;
      service.checkSession().subscribe((value) => (signedIn = value));

      http.expectNone(`${API}/auth/me`);
      expect(signedIn).toBe(true);
    });

    it('answers false when /auth/me fails', () => {
      let signedIn: boolean | undefined;
      service.checkSession().subscribe((value) => (signedIn = value));
      http.expectOne(`${API}/auth/me`).flush(null, { status: 401, statusText: 'Unauthorized' });

      expect(signedIn).toBe(false);
      expect(service.currentUser()).toBeNull();
    });

    // authGuard redirects to /welcome, whose guestGuard checks again
    it('does not call the API again once signed out', () => {
      service.checkSession().subscribe();
      http.expectOne(`${API}/auth/me`).flush(null, { status: 401, statusText: 'Unauthorized' });
      let signedIn: boolean | undefined;
      service.checkSession().subscribe((value) => (signedIn = value));

      http.expectNone(`${API}/auth/me`);
      expect(signedIn).toBe(false);
    });

    it('does not call the API after a rejected refresh', () => {
      service.currentUser.set(me);
      service.refreshSession().subscribe({ error: () => undefined });
      http
        .expectOne(`${API}/auth/refresh`)
        .flush({ code: 'auth.refresh.invalid_token' }, { status: 401, statusText: 'Unauthorized' });
      let signedIn: boolean | undefined;
      service.checkSession().subscribe((value) => (signedIn = value));

      http.expectNone(`${API}/auth/me`);
      expect(signedIn).toBe(false);
    });

    it('does not call the API after a logout', () => {
      vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
      service.currentUser.set(me);
      service.logout().subscribe();
      http.expectOne(`${API}/auth/logout`).flush({});
      let signedIn: boolean | undefined;
      service.checkSession().subscribe((value) => (signedIn = value));

      http.expectNone(`${API}/auth/me`);
      expect(signedIn).toBe(false);
    });
  });

  describe('refreshSession', () => {
    it('shares a single refresh between concurrent callers', () => {
      const done = vi.fn();
      service.refreshSession().subscribe(done);
      service.refreshSession().subscribe(done);

      const req = http.expectOne(`${API}/auth/refresh`);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual({});
      req.flush({});

      expect(done).toHaveBeenCalledTimes(2);
    });

    it('starts a new refresh once the previous one is over', () => {
      service.refreshSession().subscribe();
      http.expectOne(`${API}/auth/refresh`).flush({});
      service.refreshSession().subscribe();
      http.expectOne(`${API}/auth/refresh`).flush({});
    });

    it('ends the session when the refresh token is rejected', () => {
      service.currentUser.set(me);
      const error = vi.fn();
      service.refreshSession().subscribe({ error });
      http
        .expectOne(`${API}/auth/refresh`)
        .flush({ code: 'auth.refresh.token_reused' }, { status: 401, statusText: 'Unauthorized' });

      expect(error).toHaveBeenCalled();
      expect(service.currentUser()).toBeNull();
      expect(service.sessionInterrupted()).toBe(true);
    });

    it('does not report an interrupted session on another rejection', () => {
      service.currentUser.set(me);
      service.refreshSession().subscribe({ error: () => undefined });
      http
        .expectOne(`${API}/auth/refresh`)
        .flush({ code: 'auth.refresh.invalid_token' }, { status: 401, statusText: 'Unauthorized' });

      expect(service.currentUser()).toBeNull();
      expect(service.sessionInterrupted()).toBe(false);
    });

    it('keeps the session on throttle, network or server errors', () => {
      service.currentUser.set(me);
      const error = vi.fn();
      service.refreshSession().subscribe({ error });
      http.expectOne(`${API}/auth/refresh`).flush(null, { status: 429, statusText: 'Too Many' });

      expect(error).toHaveBeenCalled();
      expect(service.currentUser()).toEqual(me);
    });
  });

  describe('logout', () => {
    it('clears the user and goes to /welcome once the API has answered', () => {
      const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
      service.currentUser.set(me);
      service.logout().subscribe();

      const req = http.expectOne(`${API}/auth/logout`);
      expect(req.request.method).toBe('POST');
      expect(navigate).not.toHaveBeenCalled();
      req.flush({});

      expect(service.currentUser()).toBeNull();
      expect(navigate).toHaveBeenCalledWith(['/welcome']);
    });

    it('keeps the session when the logout fails', () => {
      const navigate = vi.spyOn(TestBed.inject(Router), 'navigate');
      service.currentUser.set(me);
      const error = vi.fn();
      service.logout().subscribe({ error });
      http.expectOne(`${API}/auth/logout`).flush(null, { status: 500, statusText: 'Error' });

      expect(error).toHaveBeenCalled();
      expect(service.currentUser()).toEqual(me);
      expect(navigate).not.toHaveBeenCalled();
    });
  });

  it('builds the admin login URL returning to the app root', () => {
    const returnUrl = encodeURIComponent(`${window.location.origin}/`);
    expect(service.loginUrl).toBe(`https://admin.test/auth/login?returnUrl=${returnUrl}`);
  });

  it('builds the admin register URL without returnUrl', () => {
    expect(service.registerUrl).toBe('https://admin.test/auth/register');
  });

  it('builds the admin profile URL', () => {
    expect(service.profileUrl).toBe('https://admin.test/me');
  });

  // The admin redirects its root to its current home page (/apps): nothing to follow here
  it('builds the admin home URL', () => {
    expect(service.adminHomeUrl).toBe('https://admin.test/');
  });
});
