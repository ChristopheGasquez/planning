import { TestBed } from '@angular/core/testing';
import { TranslocoTestingModule } from '@jsverse/transloco';

import { AuthService } from '../../core/services/auth.service';
import { AccessDenied } from './access-denied';

describe('AccessDenied', () => {
  it('explains the missing access and links to the admin dashboard', async () => {
    await TestBed.configureTestingModule({
      imports: [
        AccessDenied,
        TranslocoTestingModule.forRoot({
          langs: {
            fr: { accessDenied: { title: 'Accès refusé', dashboard: 'Retour à mon espace' } },
          },
          translocoConfig: { availableLangs: ['fr'], defaultLang: 'fr' },
        }),
      ],
      providers: [
        { provide: AuthService, useValue: { dashboardUrl: 'https://admin.test/dashboard' } },
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(AccessDenied);
    await fixture.whenStable();

    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('h1')?.textContent).toContain('Accès refusé');
    const link = element.querySelector('a')!;
    expect(link.textContent).toContain('Retour à mon espace');
    expect(link.getAttribute('href')).toBe('https://admin.test/dashboard');
  });
});
