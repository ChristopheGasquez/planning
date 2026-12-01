import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { Component, inject } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';

// Translation keys, with shared params
export interface ConfirmData {
  title: string;
  message: string;
  confirm: string;
  /** A second action, before the main one. */
  other?: string;
  params?: Record<string, unknown>;
}

@Component({
  selector: 'app-confirm-dialog',
  imports: [TranslocoPipe],
  templateUrl: './confirm-dialog.html',
  host: { class: 'dialog' },
})
export class ConfirmDialog {
  protected readonly data = inject<ConfirmData>(DIALOG_DATA);
  protected readonly dialogRef = inject<DialogRef<boolean | 'other'>>(DialogRef);
}
