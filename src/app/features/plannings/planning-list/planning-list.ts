import { CdkMenu, CdkMenuItem, CdkMenuTrigger } from '@angular/cdk/menu';
import { Component, inject } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink, RouterOutlet } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { filter, switchMap } from 'rxjs/operators';

import { PlanningSummary } from '../../../core/models/planning.model';
import { ConfirmService } from '../../../core/services/confirm.service';
import { PlanningApiService } from '../../../core/services/planning-api.service';
import { ProgressService } from '../../../core/services/progress.service';
import { ToastService } from '../../../core/services/toast.service';
import { MoreIcon } from '../../../shared/components/more-icon/more-icon';
import { PlusIcon } from '../../../shared/components/plus-icon/plus-icon';
import { TimePipe } from '../../../shared/pipes/time.pipe';

@Component({
  selector: 'app-planning-list',
  imports: [
    RouterLink,
    PlusIcon,
    MoreIcon,
    RouterOutlet,
    TranslocoPipe,
    TimePipe,
    CdkMenuTrigger,
    CdkMenu,
    CdkMenuItem,
  ],
  templateUrl: './planning-list.html',
  styleUrl: './planning-list.scss',
})
export class PlanningList {
  readonly #api = inject(PlanningApiService);
  readonly #confirm = inject(ConfirmService);
  readonly #toast = inject(ToastService);

  protected readonly plannings = rxResource({ stream: () => this.#api.list() });

  constructor() {
    inject(ProgressService).track(this.plannings.isLoading);
  }

  protected clear(planning: PlanningSummary): void {
    this.#confirm
      .ask({
        title: 'plannings.clearConfirm.title',
        message: 'plannings.clearConfirm.message',
        confirm: 'plannings.clearConfirm.action',
        params: { name: planning.name },
      })
      .pipe(
        filter(Boolean),
        switchMap(() => this.#api.clear(planning.id)),
      )
      .subscribe({
        next: ({ code, params }) => this.#toast.show(`api.${code}`, params),
        error: (error: unknown) => this.#toast.error(error),
      });
  }

  protected delete(planning: PlanningSummary): void {
    this.#confirm
      .ask({
        title: 'plannings.deleteConfirm.title',
        message: 'plannings.deleteConfirm.message',
        confirm: 'plannings.deleteConfirm.action',
        params: { name: planning.name },
      })
      .pipe(
        filter(Boolean),
        switchMap(() => this.#api.delete(planning.id)),
      )
      .subscribe({
        next: ({ code, params }) => {
          this.#toast.show(`api.${code}`, params);
          this.plannings.reload();
        },
        error: (error: unknown) => this.#toast.error(error),
      });
  }
}
