import { CdkMenu, CdkMenuItem, CdkMenuTrigger } from '@angular/cdk/menu';
import { DialogRef } from '@angular/cdk/dialog';
import { Component, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { Observable } from 'rxjs';
import { filter, map, switchMap } from 'rxjs/operators';

import { Planning } from '../../../core/models/planning.model';
import { planningDays } from '../../../core/planning/days';
import { formatDuration } from '../../../core/planning/time';
import { ConfirmService } from '../../../core/services/confirm.service';
import { PlanningApiService } from '../../../core/services/planning-api.service';
import { ToastService } from '../../../core/services/toast.service';
import { CloseIcon } from '../../../shared/components/close-icon/close-icon';
import { ConfirmData } from '../../../shared/components/confirm-dialog/confirm-dialog';
import { MoreIcon } from '../../../shared/components/more-icon/more-icon';
import { Swatch } from '../../../shared/components/swatch/swatch';
import { TimePipe } from '../../../shared/pipes/time.pipe';

interface Toast {
  key: string;
  params?: Record<string, unknown>;
}

@Component({
  selector: 'app-event-detail',
  imports: [
    RouterLink,
    TranslocoPipe,
    TimePipe,
    CdkMenuTrigger,
    CdkMenu,
    CdkMenuItem,
    CloseIcon,
    MoreIcon,
    Swatch,
  ],
  templateUrl: './event-detail.html',
  styleUrl: './event-detail.scss',
  host: { class: 'dialog' },
})
export class EventDetail {
  readonly #route = inject(ActivatedRoute);
  readonly #api = inject(PlanningApiService);
  readonly #confirm = inject(ConfirmService);
  readonly #toast = inject(ToastService);
  readonly #dialogRef = inject(DialogRef);
  readonly #transloco = inject(TranslocoService);

  // Fresh planning, loaded by the route resolver: it has the event
  protected readonly planning = this.#route.snapshot.data['planning'] as Planning;
  protected readonly event = this.planning.events.find(
    (event) => event.id === this.#route.snapshot.paramMap.get('eventId'),
  )!;
  readonly #day = Number(this.#route.snapshot.queryParamMap.get('day'));
  protected readonly series = this.event.days.length > 1;
  // The clicked day of a series: "Modifier ce jour seulement" needs it
  protected readonly day = this.series && this.event.days.includes(this.#day) ? this.#day : null;
  // An unknown category is "Non définie" as well
  protected readonly category = this.planning.categories.find(
    (category) => category.id === this.event.categoryId,
  );
  // In the planning order, as a sentence: "Samedi, lundi"
  protected readonly dayNames = planningDays(this.planning.firstDay, this.planning.dayCount)
    .filter((day) => this.event.days.includes(day))
    .map((day, index) => this.#transloco.translate(`${index ? 'daysInText' : 'days'}.${day}`))
    .join(', ');
  protected readonly duration = formatDuration(
    this.event.endMinute - this.event.startMinute,
    inject(TranslocoService).getActiveLang(),
  );

  protected close(): void {
    this.#dialogRef.close();
  }

  /** The whole event: for a series, all its days (spec 6.2). */
  protected delete(): void {
    const keys = this.series ? 'eventDetail.deleteSeriesConfirm' : 'eventDetail.deleteConfirm';
    const request = () =>
      this.#api
        .deleteEvent(this.planning.id, this.event.id)
        .pipe(map(({ code, params }) => ({ key: `api.${code}`, params })));
    this.#remove(
      {
        title: `${keys}.title`,
        message: `${keys}.message`,
        confirm: `${keys}.action`,
        params: { title: this.event.title },
      },
      request,
    );
  }

  /** The clicked day of a series: the series keeps its other days. */
  protected deleteDay(day: number): void {
    const days = this.event.days.filter((item) => item !== day);
    const request = () =>
      this.#api
        .updateEvent(this.planning.id, this.event.id, { days })
        .pipe(map(() => ({ key: 'eventDetail.dayDeleted' })));
    this.#remove(
      {
        title: 'eventDetail.deleteDayConfirm.title',
        message: 'eventDetail.deleteDayConfirm.message',
        confirm: 'eventDetail.deleteDayConfirm.action',
        params: { title: this.event.title, day: this.#transloco.translate(`daysInText.${day}`) },
      },
      request,
    );
  }

  /** Sends the request once the user confirms. */
  #remove(question: ConfirmData, request: () => Observable<Toast>): void {
    this.#confirm
      .ask(question)
      .pipe(filter(Boolean), switchMap(request))
      .subscribe({
        next: ({ key, params }) => {
          this.#toast.show(key, params);
          // Back to the grid, which reloads
          this.#dialogRef.close();
        },
        error: (error: unknown) => this.#toast.error(error),
      });
  }
}
