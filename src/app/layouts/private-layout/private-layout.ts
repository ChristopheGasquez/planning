import {
  CdkMenu,
  CdkMenuGroup,
  CdkMenuItem,
  CdkMenuItemRadio,
  CdkMenuTrigger,
} from '@angular/cdk/menu';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { finalize } from 'rxjs/operators';

import { AuthService } from '../../core/services/auth.service';
import { Theme, ThemeService } from '../../core/services/theme.service';

@Component({
  selector: 'app-private-layout',
  imports: [
    RouterLink,
    RouterOutlet,
    TranslocoPipe,
    CdkMenuTrigger,
    CdkMenu,
    CdkMenuGroup,
    CdkMenuItem,
    CdkMenuItemRadio,
  ],
  templateUrl: './private-layout.html',
  styleUrl: './private-layout.scss',
  host: { class: 'private-layout' },
})
export class PrivateLayout {
  protected readonly authService = inject(AuthService);
  protected readonly themeService = inject(ThemeService);
  protected readonly loggingOut = signal(false);
  protected readonly initial = computed(
    () => this.authService.currentUser()?.name.charAt(0).toUpperCase() ?? '',
  );

  protected logout(): void {
    this.loggingOut.set(true);
    this.authService
      .logout()
      .pipe(finalize(() => this.loggingOut.set(false)))
      // A failed logout keeps the session (cookies not cleared): the user can retry
      .subscribe({ error: () => undefined });
  }

  protected selectTheme(theme: Theme): void {
    this.themeService.theme.set(theme);
  }
}
