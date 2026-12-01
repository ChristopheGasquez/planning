import { inject, Pipe, PipeTransform } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { TranslocoService } from '@jsverse/transloco';

import { formatTime } from '../../core/planning/time';

// Impure: the language can change while the grid is shown
@Pipe({ name: 'time', pure: false })
export class TimePipe implements PipeTransform {
  readonly #lang = toSignal(inject(TranslocoService).langChanges$, { requireSync: true });

  transform(minute: number): string {
    return formatTime(minute, this.#lang());
  }
}
