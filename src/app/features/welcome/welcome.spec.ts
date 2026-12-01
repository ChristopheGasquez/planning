import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { TranslocoTestingModule } from '@jsverse/transloco';

import { AuthService } from '../../core/services/auth.service';
import { Welcome } from './welcome';

describe('Welcome', () => {
  async function render(sessionInterrupted = false) {
    await TestBed.configureTestingModule({
      imports: [
        Welcome,
        TranslocoTestingModule.forRoot({
          langs: {
            fr: {
              welcome: {
                login: 'Se connecter',
                register: 'Créer un compte',
                sessionInterrupted: 'Votre session a été interrompue.',
              },
            },
          },
          translocoConfig: { availableLangs: ['fr'], defaultLang: 'fr' },
        }),
      ],
      providers: [
        {
          provide: AuthService,
          useValue: {
            loginUrl: 'https://admin.test/login',
            registerUrl: 'https://admin.test/reg',
            sessionInterrupted: signal(sessionInterrupted),
          },
        },
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(Welcome);
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  it('links to the admin login and register pages', async () => {
    const links = (await render()).querySelectorAll('.welcome__actions a');
    expect(links[0].textContent).toContain('Créer un compte');
    expect(links[0].getAttribute('href')).toBe('https://admin.test/reg');
    expect(links[1].textContent).toContain('Se connecter');
    expect(links[1].getAttribute('href')).toBe('https://admin.test/login');
  });

  it('explains an interrupted session', async () => {
    const notice = (await render(true)).querySelector('.welcome__interrupted');
    expect(notice?.getAttribute('role')).toBe('alert');
    expect(notice?.textContent).toContain('Votre session a été interrompue.');
  });

  it('shows no notice otherwise', async () => {
    expect((await render()).querySelector('.welcome__interrupted')).toBeNull();
  });

  it('shows the four highlights', async () => {
    expect((await render()).querySelectorAll('.welcome__features h2')).toHaveLength(4);
  });

  it('hides the decorative week from screen readers', async () => {
    const preview = (await render()).querySelector('.welcome__preview')!;
    expect(preview.getAttribute('aria-hidden')).toBe('true');
    expect(preview.querySelectorAll('.welcome__day')).toHaveLength(5);
  });
});
