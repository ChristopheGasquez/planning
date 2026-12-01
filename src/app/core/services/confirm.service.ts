import { Dialog } from '@angular/cdk/dialog';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

import { ConfirmData, ConfirmDialog } from '../../shared/components/confirm-dialog/confirm-dialog';

@Injectable({ providedIn: 'root' })
export class ConfirmService {
  readonly #dialog = inject(Dialog);

  /** True only when the user confirms; Escape, backdrop and Cancel answer false. */
  ask(data: ConfirmData): Observable<boolean> {
    return this.#open(data).pipe(map((answer) => answer === true));
  }

  /** With a second action: the one the user picks, null on Escape, backdrop or Cancel. */
  choose(data: ConfirmData & { other: string }): Observable<'confirm' | 'other' | null> {
    return this.#open(data).pipe(
      map((answer) => (answer === true ? 'confirm' : answer === 'other' ? 'other' : null)),
    );
  }

  #open(data: ConfirmData): Observable<boolean | 'other' | undefined> {
    return this.#dialog.open<boolean | 'other'>(ConfirmDialog, {
      data,
      ariaLabelledBy: 'confirm-dialog-title',
    }).closed;
  }
}
