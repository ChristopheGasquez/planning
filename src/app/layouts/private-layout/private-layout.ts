import {
  CdkMenu,
  CdkMenuGroup,
  CdkMenuItem,
  CdkMenuItemRadio,
  CdkMenuTrigger,
} from '@angular/cdk/menu';
import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  NavigationCancel,
  NavigationEnd,
  NavigationError,
  NavigationStart,
  Router,
  RouterLink,
  RouterOutlet,
} from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { filter, finalize, map } from 'rxjs/operators';

import { AuthService } from '../../core/services/auth.service';
import { ProgressService } from '../../core/services/progress.service';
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
})
export class PrivateLayout {
  protected readonly authService = inject(AuthService);
  protected readonly themeService = inject(ThemeService);
  protected readonly progress = inject(ProgressService);
  readonly #router = inject(Router);
  protected readonly loggingOut = signal(false);
  // Resolvers and lazy pages: a navigation can take a while
  protected readonly navigating = toSignal(
    this.#router.events.pipe(
      filter(
        (event) =>
          event instanceof NavigationStart ||
          event instanceof NavigationEnd ||
          event instanceof NavigationCancel ||
          event instanceof NavigationError,
      ),
      map((event) => event instanceof NavigationStart),
    ),
    { initialValue: false },
  );
  /** The page of the route has its own header on mobile (route data `compactHeader`). */
  protected readonly compactHeader = toSignal(
    this.#router.events.pipe(
      filter((event) => event instanceof NavigationEnd),
      map(() => {
        let route = this.#router.routerState.snapshot.root;
        while (route.firstChild) {
          route = route.firstChild;
        }
        return route.data['compactHeader'] === true;
      }),
    ),
    { initialValue: false },
  );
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
