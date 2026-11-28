import { TestBed } from '@angular/core/testing';
import { TranslocoTestingModule } from '@jsverse/transloco';

import { AuthService } from '../../core/services/auth.service';
import { Welcome } from './welcome';

describe('Welcome', () => {
  it('links to the admin login and register pages', async () => {
    await TestBed.configureTestingModule({
      imports: [
        Welcome,
        TranslocoTestingModule.forRoot({
          langs: { fr: { welcome: { login: 'Se connecter', register: "S'inscrire" } } },
          translocoConfig: { availableLangs: ['fr'], defaultLang: 'fr' },
        }),
      ],
      providers: [
        {
          provide: AuthService,
          useValue: { loginUrl: 'https://admin.test/login', registerUrl: 'https://admin.test/reg' },
        },
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(Welcome);
    await fixture.whenStable();

    const links = (fixture.nativeElement as HTMLElement).querySelectorAll('a');
    expect(links[0].textContent).toContain('Se connecter');
    expect(links[0].getAttribute('href')).toBe('https://admin.test/login');
    expect(links[1].textContent).toContain("S'inscrire");
    expect(links[1].getAttribute('href')).toBe('https://admin.test/reg');
  });
});
