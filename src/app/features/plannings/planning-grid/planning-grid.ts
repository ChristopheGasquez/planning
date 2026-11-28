import { Component, computed, inject, linkedSignal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink, RouterOutlet } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';

import { Planning } from '../../../core/models/planning.model';
import { lastDay, planningDays } from '../../../core/planning/days';
import { layoutDay } from '../../../core/planning/overlap';
import { PlanningApiService } from '../../../core/services/planning-api.service';
import { ToastService } from '../../../core/services/toast.service';
import { BackIcon } from '../../../shared/components/back-icon/back-icon';
import { TimePipe } from '../../../shared/pipes/time.pipe';

@Component({
  selector: 'app-planning-grid',
  imports: [RouterLink, RouterOutlet, TranslocoPipe, TimePipe, BackIcon],
  templateUrl: './planning-grid.html',
  styleUrl: './planning-grid.scss',
})
export class PlanningGrid {
  readonly #api = inject(PlanningApiService);
  readonly #toast = inject(ToastService);
  readonly #data = toSignal(inject(ActivatedRoute).data, { requireSync: true });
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

  protected refresh(): void {
    this.#api.get(this.planning().id).subscribe({
      next: (planning) => this.planning.set(planning),
      error: (error: unknown) => this.#toast.error(error),
    });
  }
}
