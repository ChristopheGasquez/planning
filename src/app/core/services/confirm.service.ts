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
    return this.#dialog
      .open<boolean>(ConfirmDialog, { data, ariaLabelledBy: 'confirm-dialog-title' })
      .closed.pipe(map((confirmed) => confirmed === true));
  }
}
