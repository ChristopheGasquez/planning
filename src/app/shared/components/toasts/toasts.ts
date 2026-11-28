import { Component, inject } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';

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
}
