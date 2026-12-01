import { effect, inject, Injectable, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Title } from '@angular/platform-browser';
import { ActivatedRouteSnapshot, RouterStateSnapshot, TitleStrategy } from '@angular/router';
import { TranslocoService } from '@jsverse/transloco';

import { Planning } from '../models/planning.model';

/**
 * Tab title from the `title` keys of the active routes, deepest first, then the app name:
 * "Nouvel événement · Planning de Lucas · Plannings".
 */
@Injectable({ providedIn: 'root' })
export class PageTitleStrategy extends TitleStrategy {
  readonly #title = inject(Title);
  readonly #transloco = inject(TranslocoService);
  readonly #snapshot = signal<RouterStateSnapshot | null>(null);
  readonly #translation = toSignal(this.#transloco.selectTranslation());
  /** Set by the grid: the resolved planning keeps its old name after a rename. */
  readonly planningName = signal<string | null>(null);

  constructor() {
    super();
    effect(() => {
      const snapshot = this.#snapshot();
      if (snapshot && this.#translation()) {
        this.#title.setTitle(this.#build(snapshot));
      }
    });
  }

  override updateTitle(snapshot: RouterStateSnapshot): void {
    this.#snapshot.set(snapshot);
  }

  #build(snapshot: RouterStateSnapshot): string {
    const parts = [this.#transloco.translate('header.title')];
    for (
      let route: ActivatedRouteSnapshot | null = snapshot.root;
      route;
      route = route.firstChild
    ) {
      const key = route.routeConfig?.title;
      if (typeof key === 'string') {
        const planning = route.data['planning'] as Planning | undefined;
        const eventId = route.paramMap.get('eventId');
        const event = planning?.events.find((item) => item.id === eventId);
        const name = this.planningName() ?? planning?.name;
        parts.unshift(this.#transloco.translate(key, { name, title: event?.title }));
      }
    }
    return parts.join(' · ');
  }
}
