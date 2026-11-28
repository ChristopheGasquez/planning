import { CdkMenu, CdkMenuItem, CdkMenuTrigger } from '@angular/cdk/menu';
import { Component, computed, inject, linkedSignal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink, RouterOutlet } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';

import { Planning } from '../../../core/models/planning.model';
import { lastDay, planningDays } from '../../../core/planning/days';
import { slotAt } from '../../../core/planning/event-rules';
import { layoutDay } from '../../../core/planning/overlap';
import { PlanningApiService } from '../../../core/services/planning-api.service';
import { ToastService } from '../../../core/services/toast.service';
import { BackIcon } from '../../../shared/components/back-icon/back-icon';
import { MoreIcon } from '../../../shared/components/more-icon/more-icon';
import { TimePipe } from '../../../shared/pipes/time.pipe';

@Component({
  selector: 'app-planning-grid',
  imports: [
    RouterLink,
    RouterOutlet,
    TranslocoPipe,
    TimePipe,
    CdkMenuTrigger,
    CdkMenu,
    CdkMenuItem,
    BackIcon,
    MoreIcon,
  ],
  templateUrl: './planning-grid.html',
  styleUrl: './planning-grid.scss',
})
export class PlanningGrid {
  readonly #api = inject(PlanningApiService);
  readonly #toast = inject(ToastService);
  readonly #router = inject(Router);
  readonly #route = inject(ActivatedRoute);
  readonly #data = toSignal(this.#route.data, { requireSync: true });
  // Loaded by the route resolver, reloaded when a dialog closes
  protected readonly planning = linkedSignal(() => this.#data()['planning'] as Planning);
  readonly #today = new Date().getDay() || 7; // ISO day

  protected readonly days = computed(() => {
    const { firstDay, dayCount, events, categories } = this.planning();
    const byId = new Map(categories.map((category) => [category.id, category]));
    return planningDays(firstDay, dayCount).map((day) => ({
      day,
      today: day === this.#today,
      events: layoutDay(events.filter((event) => event.day === day)).map((placed) => ({
        ...placed,
        // An unknown category is "Non défini" as well
        category: placed.event.categoryId ? byId.get(placed.event.categoryId) : undefined,
      })),
    }));
  });

  /** Whole hours of the range, for the lines and labels. */
  protected readonly hours = computed(() => {
    const { startMinute, endMinute } = this.planning();
    const hours: number[] = [];
    for (let minute = Math.ceil(startMinute / 60) * 60; minute <= endMinute; minute += 60) {
      hours.push(minute);
    }
    return hours;
  });

  protected readonly lastDay = computed(() =>
    lastDay(this.planning().firstDay, this.planning().dayCount),
  );

  /** Share of the range before a minute, in %. */
  protected offset(minute: number): number {
    const { startMinute, endMinute } = this.planning();
    return ((minute - startMinute) / (endMinute - startMinute)) * 100;
  }

  /** Click on an empty part of a day (spec 6.1); a click on a block is not one. */
  protected createAt(event: MouseEvent, day: number): void {
    if (event.target !== event.currentTarget) {
      return;
    }
    const column = event.currentTarget as HTMLElement;
    const { startMinute, endMinute } = this.planning();
    const minute = startMinute + (event.offsetY / column.clientHeight) * (endMinute - startMinute);
    this.#router.navigate(['events', 'new'], {
      relativeTo: this.#route,
      queryParams: { day, start: slotAt(minute, this.planning()).startMinute },
    });
  }

  protected refresh(): void {
    this.#api.get(this.planning().id).subscribe({
      next: (planning) => this.planning.set(planning),
      error: (error: unknown) => this.#toast.error(error),
    });
  }
}
