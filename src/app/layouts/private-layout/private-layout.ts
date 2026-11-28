import { Component, inject, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { finalize } from 'rxjs/operators';

import { AuthService } from '../../core/services/auth.service';
import { Theme, ThemeService } from '../../core/services/theme.service';

@Component({
  selector: 'app-private-layout',
  imports: [RouterOutlet, TranslocoPipe],
  templateUrl: './private-layout.html',
})
export class PrivateLayout {
  protected readonly authService = inject(AuthService);
  protected readonly themeService = inject(ThemeService);
  protected readonly loggingOut = signal(false);

  protected logout(): void {
    this.loggingOut.set(true);
    this.authService
      .logout()
      .pipe(finalize(() => this.loggingOut.set(false)))
      // A failed logout keeps the session (cookies not cleared): the user can retry
      .subscribe({ error: () => undefined });
  }

  protected selectTheme(event: Event): void {
    this.themeService.theme.set((event.target as HTMLSelectElement).value as Theme);
  }
}
