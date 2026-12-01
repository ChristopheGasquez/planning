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

  /** A block of a series: this day or the whole series (spec 6.2). */
  protected delete(): void {
    const title = 'eventDetail.deleteConfirm.title';
    const day = this.day;
    const deletion: Observable<Toast | null> = day
      ? this.#confirm
          .choose({
            title,
            message: 'eventDetail.deleteSeries.message',
            other: 'eventDetail.deleteSeries.day',
            confirm: 'eventDetail.deleteSeries.series',
            params: {
              title: this.event.title,
              day: this.#transloco.translate(`daysInText.${day}`),
            },
          })
          .pipe(
            switchMap((choice) =>
              choice === 'other' ? this.#deleteDay(day) : choice ? this.#deleteEvent() : [null],
            ),
          )
      : this.#confirm
          .ask({
            title,
            // A series without its clicked day: the whole series only
            message: this.series
              ? 'eventDetail.deleteSeries.messageAll'
              : 'eventDetail.deleteConfirm.message',
            confirm: this.series
              ? 'eventDetail.deleteSeries.series'
              : 'eventDetail.deleteConfirm.action',
            params: { title: this.event.title },
          })
          .pipe(switchMap((confirmed) => (confirmed ? this.#deleteEvent() : [null])));
    deletion.pipe(filter(Boolean)).subscribe({
      next: ({ key, params }) => {
        this.#toast.show(key, params);
        // Back to the grid, which reloads
        this.#dialogRef.close();
      },
      error: (error: unknown) => this.#toast.error(error),
    });
  }

  #deleteEvent(): Observable<Toast> {
    return this.#api
      .deleteEvent(this.planning.id, this.event.id)
      .pipe(map(({ code, params }) => ({ key: `api.${code}`, params })));
  }

  /** The series keeps its other days. */
  #deleteDay(day: number): Observable<Toast> {
    const days = this.event.days.filter((item) => item !== day);
    return this.#api
      .updateEvent(this.planning.id, this.event.id, { days })
      .pipe(map(() => ({ key: 'eventDetail.dayDeleted' })));
  }
}
