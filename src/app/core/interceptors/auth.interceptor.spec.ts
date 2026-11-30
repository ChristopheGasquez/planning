import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';

import { MeResponse } from '../models/me.model';
import { AppConfigService } from '../services/app-config.service';
import { AuthService } from '../services/auth.service';
import { authInterceptor } from './auth.interceptor';

const API = 'https://api.test';
const unauthorized = { status: 401, statusText: 'Unauthorized' };

describe('authInterceptor', () => {
  let client: HttpClient;
  let http: HttpTestingController;
  let auth: AuthService;
  let navigate: ReturnType<typeof vi.spyOn>;
  const config = { apiUrl: API, adminUrl: 'https://admin.test' };

  beforeEach(() => {
    config.apiUrl = API;
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: AppConfigService, useValue: config },
      ],
    });
    client = TestBed.inject(HttpClient);
    http = TestBed.inject(HttpTestingController);
    auth = TestBed.inject(AuthService);
    navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
  });

  afterEach(() => http.verify());

  it('sends API requests with credentials', () => {
    client.get(`${API}/plannings`).subscribe();
    expect(http.expectOne(`${API}/plannings`).request.withCredentials).toBe(true);
  });

  it('leaves front requests untouched', () => {
    client.get('/i18n/fr.json').subscribe();
    expect(http.expectOne('/i18n/fr.json').request.withCredentials).toBe(false);
  });

  it('leaves every request untouched while the config is not loaded', () => {
    config.apiUrl = '';
    client.get('/config.json').subscribe();
    expect(http.expectOne('/config.json').request.withCredentials).toBe(false);
  });

  it('refreshes then replays a request rejected with a 401 without code', () => {
    let body: unknown;
    client.get(`${API}/plannings`).subscribe((value) => (body = value));

    http.expectOne(`${API}/plannings`).flush(null, unauthorized);
    http.expectOne(`${API}/auth/refresh`).flush({});
    http.expectOne(`${API}/plannings`).flush(['ok']);

    expect(body).toEqual(['ok']);
  });

  it('shares one refresh between concurrent requests', () => {
    client.get(`${API}/a`).subscribe();
    client.get(`${API}/b`).subscribe();

    http.expectOne(`${API}/a`).flush(null, unauthorized);
    http.expectOne(`${API}/b`).flush(null, unauthorized);
    http.expectOne(`${API}/auth/refresh`).flush({});
    http.expectOne(`${API}/a`).flush({});
    http.expectOne(`${API}/b`).flush({});
  });

  it('passes business 401s through without refreshing', () => {
    const error = vi.fn();
    client.get(`${API}/plannings`).subscribe({ error });

    http.expectOne(`${API}/plannings`).flush({ code: 'some.business.error' }, unauthorized);

    http.expectNone(`${API}/auth/refresh`);
    expect(error).toHaveBeenCalled();
  });

  it('passes other errors through without refreshing', () => {
    const error = vi.fn();
    client.get(`${API}/plannings`).subscribe({ error });

    http.expectOne(`${API}/plannings`).flush(null, { status: 500, statusText: 'Error' });

    http.expectNone(`${API}/auth/refresh`);
    expect(error).toHaveBeenCalled();
  });

  it('goes to /access-denied on a 403 auth.permission.denied, and passes the error on', () => {
    const error = vi.fn();
    client.get(`${API}/plannings`).subscribe({ error });

    http
      .expectOne(`${API}/plannings`)
      .flush({ code: 'auth.permission.denied' }, { status: 403, statusText: 'Forbidden' });

    expect(navigate).toHaveBeenCalledWith(['/access-denied']);
    expect(error).toHaveBeenCalled();
  });

  it('passes other 403s through', () => {
    const error = vi.fn();
    client.get(`${API}/plannings`).subscribe({ error });

    http
      .expectOne(`${API}/plannings`)
      .flush({ code: 'origin.not_allowed' }, { status: 403, statusText: 'Forbidden' });

    expect(navigate).not.toHaveBeenCalled();
    expect(error).toHaveBeenCalled();
  });

  it('never refreshes on a rejected refresh', () => {
    const error = vi.fn();
    client.post(`${API}/auth/refresh`, {}).subscribe({ error });

    http.expectOne(`${API}/auth/refresh`).flush(null, unauthorized);

    expect(error).toHaveBeenCalled();
  });

  it('goes to /welcome when the session is lost while signed in', () => {
    auth.currentUser.set({ id: '1' } as MeResponse);
    const error = vi.fn();
    client.get(`${API}/plannings`).subscribe({ error });

    http.expectOne(`${API}/plannings`).flush(null, unauthorized);
    http
      .expectOne(`${API}/auth/refresh`)
      .flush({ code: 'auth.refresh.invalid_token' }, unauthorized);

    expect(error).toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith(['/welcome']);
  });

  it('lets the guard redirect when the startup check fails', () => {
    client.get(`${API}/auth/me`).subscribe({ error: () => undefined });

    http.expectOne(`${API}/auth/me`).flush(null, unauthorized);
    http
      .expectOne(`${API}/auth/refresh`)
      .flush({ code: 'auth.refresh.invalid_token' }, unauthorized);

    expect(navigate).not.toHaveBeenCalled();
  });

  it('keeps the session when the refresh fails for another reason', () => {
    auth.currentUser.set({ id: '1' } as MeResponse);
    client.get(`${API}/plannings`).subscribe({ error: () => undefined });

    http.expectOne(`${API}/plannings`).flush(null, unauthorized);
    http.expectOne(`${API}/auth/refresh`).flush(null, { status: 429, statusText: 'Too Many' });

    expect(navigate).not.toHaveBeenCalled();
    expect(auth.isAuthenticated()).toBe(true);
  });
});
