import { TestBed } from '@angular/core/testing';
import { TranslocoTestingModule } from '@jsverse/transloco';

import { ToastService } from '../../../core/services/toast.service';
import { Toasts } from './toasts';

describe('Toasts', () => {
  async function render() {
    await TestBed.configureTestingModule({
      imports: [
        Toasts,
        TranslocoTestingModule.forRoot({
          langs: {
            fr: {
              common: { close: 'Fermer' },
              api: { planning: { cleared: 'Planning vidé : {{ count }} événement(s)' } },
            },
          },
          translocoConfig: { availableLangs: ['fr'], defaultLang: 'fr' },
        }),
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(Toasts);
    await fixture.whenStable();
    return { fixture, element: fixture.nativeElement as HTMLElement };
  }

  it('shows the translated messages in a live region', async () => {
    const { fixture, element } = await render();

    TestBed.inject(ToastService).show('api.planning.cleared', { count: 3 });
    await fixture.whenStable();

    expect(element.querySelector('[role="status"]')?.textContent).toContain(
      'Planning vidé : 3 événement(s)',
    );
  });

  it('closes a message', async () => {
    const { fixture, element } = await render();
    TestBed.inject(ToastService).show('api.planning.cleared', { count: 3 });
    await fixture.whenStable();

    const close = element.querySelector<HTMLButtonElement>('.toast__close')!;
    expect(close.getAttribute('aria-label')).toBe('Fermer');
    close.click();
    await fixture.whenStable();

    expect(element.querySelectorAll('.toast')).toHaveLength(0);
  });
});
