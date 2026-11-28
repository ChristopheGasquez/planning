import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { of } from 'rxjs';

import { routes } from './app.routes';
import { AuthService } from './core/services/auth.service';
import { PlanningApiService } from './core/services/planning-api.service';

describe('routes', () => {
  async function navigate(url: string, signedIn: boolean) {
    TestBed.configureTestingModule({
      imports: [
        TranslocoTestingModule.forRoot({
          langs: { fr: {} },
          translocoConfig: { availableLangs: ['fr'], defaultLang: 'fr' },
        }),
      ],
      providers: [
        provideRouter(routes),
        {
          provide: AuthService,
          useValue: {
            checkSession: () => of(signedIn),
            currentUser: () => null,
            loginUrl: '',
            registerUrl: '',
          },
        },
        { provide: PlanningApiService, useValue: { list: () => of([]) } },
      ],
    });
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url);
    return { harness, url: TestBed.inject(Router).url };
  }

  it('shows the planning list to a signed-in user', async () => {
    const { harness, url } = await navigate('/', true);
    expect(url).toBe('/');
    expect(
      harness.routeNativeElement?.querySelector('app-private-layout app-planning-list'),
    ).toBeTruthy();
  });

  it('sends a signed-out user to the welcome page', async () => {
    const { harness, url } = await navigate('/', false);
    expect(url).toBe('/welcome');
    expect(harness.routeNativeElement?.querySelector('app-public-layout app-welcome')).toBeTruthy();
  });

  it('sends a signed-in user away from the welcome page', async () => {
    const { url } = await navigate('/welcome', true);
    expect(url).toBe('/');
  });

  it('redirects unknown URLs to the app root', async () => {
    const { url } = await navigate('/unknown', true);
    expect(url).toBe('/');
  });
});
