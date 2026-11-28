import { inject, Pipe, PipeTransform } from '@angular/core';
import { TranslocoService } from '@jsverse/transloco';

import { formatTime } from '../../core/planning/time';

@Pipe({ name: 'time' })
export class TimePipe implements PipeTransform {
  // The language is set once at startup (no selector yet)
  readonly #lang = inject(TranslocoService).getActiveLang();

  transform(minute: number): string {
    return formatTime(minute, this.#lang);
  }
}
