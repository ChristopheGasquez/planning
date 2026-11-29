import { computed, effect, Injectable, signal, Signal } from '@angular/core';

/** Loads that a page runs itself (after its navigation), shown by the layout progress bar. */
@Injectable({ providedIn: 'root' })
export class ProgressService {
  readonly #pending = signal(0);
  readonly active = computed(() => this.#pending() > 0);

  /**
   * Shows the bar while `loading` is true, until the caller is destroyed.
   * Call it in an injection context.
   */
  track(loading: Signal<boolean>): void {
    effect((onCleanup) => {
      if (loading()) {
        this.#pending.update((count) => count + 1);
        onCleanup(() => this.#pending.update((count) => count - 1));
      }
    });
  }
}
