import { LiveAnnouncer } from '@angular/cdk/a11y';
import { Component, effect, inject } from '@angular/core';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { take } from 'rxjs';

import { ToastService } from '../../../core/services/toast.service';
import { CloseIcon } from '../close-icon/close-icon';

@Component({
  selector: 'app-toasts',
  imports: [TranslocoPipe, CloseIcon],
  templateUrl: './toasts.html',
  styleUrl: './toasts.scss',
})
export class Toasts {
  protected readonly toastService = inject(ToastService);
  readonly #announcer = inject(LiveAnnouncer);
  readonly #transloco = inject(TranslocoService);
  #lastAnnounced = -1; // toast id

  constructor() {
    // Read out by the CDK live region, a child of body: an open dialog hides app-root, these toasts included
    effect(() => {
      for (const toast of this.toastService.toasts()) {
        if (toast.id > this.#lastAnnounced) {
          this.#lastAnnounced = toast.id;
          // Once the language is loaded: a toast at startup can come before it
          this.#transloco
            .selectTranslate(toast.key, toast.params)
            .pipe(take(1))
            .subscribe((message) => this.#announcer.announce(message));
        }
      }
    });
  }
}
