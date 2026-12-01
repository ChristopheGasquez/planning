import {
  CdkMenu,
  CdkMenuGroup,
  CdkMenuItem,
  CdkMenuItemRadio,
  CdkMenuTrigger,
} from '@angular/cdk/menu';
import { ConnectedPosition } from '@angular/cdk/overlay';
import { Component, computed, ElementRef, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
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

// Only this field ends up in the bundle
import { version } from '../../../../package.json';

import { AuthService } from '../../core/services/auth.service';
import { LanguageService } from '../../core/services/language.service';
import { ProgressService } from '../../core/services/progress.service';
import { ThemeService } from '../../core/services/theme.service';
import { ChevronLeftIcon } from '../../shared/components/chevron-left-icon/chevron-left-icon';
import { RoutedDialog } from '../../shared/components/routed-dialog/routed-dialog';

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
    ChevronLeftIcon,
  ],
  templateUrl: './private-layout.html',
  styleUrl: './private-layout.scss',
})
export class PrivateLayout {
  protected readonly authService = inject(AuthService);
  protected readonly themeService = inject(ThemeService);
  protected readonly languageService = inject(LanguageService);
  protected readonly progress = inject(ProgressService);
  readonly #router = inject(Router);
  protected readonly loggingOut = signal(false);
  protected readonly version = version;
  private readonly main = viewChild.required<ElementRef<HTMLElement>>('main');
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
  // The account menu sits on the right edge: submenus open on its left, on its right otherwise
  protected readonly submenuPosition: ConnectedPosition[] = [
    { originX: 'start', originY: 'top', overlayX: 'end', overlayY: 'top' },
    { originX: 'end', originY: 'top', overlayX: 'start', overlayY: 'top' },
  ];
  protected readonly initial = computed(
    () => this.authService.currentUser()?.name.charAt(0).toUpperCase() ?? '',
  );

  constructor() {
    // A new page (list, another planning), not a dialog nor a filter: screen readers start
    // from its content
    let page: { config: unknown; id: unknown } | undefined;
    this.#router.events
      .pipe(
        filter((event) => event instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe(() => {
        let route = this.#router.routerState.snapshot.root;
        while (route.firstChild && route.firstChild.component !== RoutedDialog) {
          route = route.firstChild;
        }
        const current = { config: route.routeConfig, id: route.params['id'] };
        if (page && (current.config !== page.config || current.id !== page.id)) {
          this.main().nativeElement.focus({ preventScroll: true });
        }
        page = current;
      });
  }

  // A fragment link would go through the router and add `#main` to the URL
  protected skipToContent(event: Event): void {
    event.preventDefault();
    this.main().nativeElement.focus();
  }

  protected logout(): void {
    this.loggingOut.set(true);
    this.authService
      .logout()
      .pipe(finalize(() => this.loggingOut.set(false)))
      // A failed logout keeps the session (cookies not cleared): the user can retry
      .subscribe({ error: () => undefined });
  }
}
