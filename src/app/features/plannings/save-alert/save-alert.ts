import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { Component, inject } from '@angular/core';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';

import { PlanningDraft } from '../../../core/models/planning.model';
import { StructureImpacts } from '../../../core/planning/structure-impacts';
import { TimePipe } from '../../../shared/pipes/time.pipe';

export interface SaveAlertData {
  impacts: StructureImpacts;
  draft: PlanningDraft;
}

@Component({
  selector: 'app-save-alert',
  imports: [TranslocoPipe, TimePipe],
  templateUrl: './save-alert.html',
  styleUrl: './save-alert.scss',
  host: { class: 'dialog dialog--wide' },
})
export class SaveAlert {
  readonly #transloco = inject(TranslocoService);
  protected readonly data = inject<SaveAlertData>(DIALOG_DATA);
  protected readonly dialogRef = inject<DialogRef<boolean>>(DialogRef);
  protected readonly removedDays = this.dayNames(this.data.impacts.removedDays);

  protected dayNames(days: number[]): string {
    // Mid-sentence: lowercase in French
    return days.map((day) => this.#transloco.translate(`daysInText.${day}`)).join(', ');
  }
}
