import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { Subject, throwError } from 'rxjs';

import { MeResponse } from '../../core/models/me.model';
import { AuthService } from '../../core/services/auth.service';
import { ThemeService } from '../../core/services/theme.service';
import { PrivateLayout } from './private-layout';

describe('PrivateLayout', () => {
  const logout = vi.fn();

  async function render() {
    await TestBed.configureTestingModule({
      imports: [
        PrivateLayout,
        TranslocoTestingModule.forRoot({
          langs: { fr: { header: { logout: 'Se déconnecter' } } },
          translocoConfig: { availableLangs: ['fr'], defaultLang: 'fr' },
        }),
      ],
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: { currentUser: () => ({ name: 'Alice' }) as MeResponse, logout },
        },
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(PrivateLayout);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    return {
      fixture,
      element,
      button: element.querySelector('button')!,
      select: element.querySelector('select')!,
    };
  }

  afterEach(() => {
    vi.resetAllMocks();
    localStorage.clear();
    document.documentElement.removeAttribute('data-theme');
  });

  it('shows the user name and the logout button', async () => {
    const { element, button } = await render();

    expect(element.querySelector('header')?.textContent).toContain('Alice');
    expect(button.textContent).toContain('Se déconnecter');
  });

  it('disables the button while logging out', async () => {
    const response = new Subject<void>();
    logout.mockReturnValue(response);
    const { fixture, button } = await render();

    button.click();
    await fixture.whenStable();
    expect(logout).toHaveBeenCalled();
    expect(button.disabled).toBe(true);

    response.complete();
    await fixture.whenStable();
    expect(button.disabled).toBe(false);
  });

  it('lets the user retry when the logout fails', async () => {
    logout.mockReturnValue(throwError(() => new Error('network')));
    const { fixture, button } = await render();

    button.click();
    await fixture.whenStable();

    expect(button.disabled).toBe(false);
  });

  it('lists every theme and selects the current one', async () => {
    localStorage.setItem('theme', 'kids');
    const { select } = await render();

    expect([...select.options].map((option) => option.value)).toEqual([
      'system',
      'elegant-light',
      'elegant-dark',
      'kids',
    ]);
    expect(select.value).toBe('kids');
  });

  it('switches the theme on change', async () => {
    const { fixture, select } = await render();

    select.value = 'elegant-dark';
    select.dispatchEvent(new Event('change'));
    await fixture.whenStable();

    expect(TestBed.inject(ThemeService).theme()).toBe('elegant-dark');
    expect(document.documentElement.getAttribute('data-theme')).toBe('elegant-dark');
  });
});
