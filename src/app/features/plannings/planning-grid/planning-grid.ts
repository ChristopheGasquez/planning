import { CdkTrapFocus } from '@angular/cdk/a11y';
import { CdkDrag, CdkDragEnd, DragConstrainPosition } from '@angular/cdk/drag-drop';
import { CdkMenu, CdkMenuItem, CdkMenuTrigger } from '@angular/cdk/menu';
import { CdkConnectedOverlay, CdkOverlayOrigin } from '@angular/cdk/overlay';
import {
  afterNextRender,
  Component,
  computed,
  ElementRef,
  inject,
  Injector,
  linkedSignal,
  signal,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink, RouterOutlet } from '@angular/router';
import { NgTemplateOutlet } from '@angular/common';
import { TranslocoPipe } from '@jsverse/transloco';

import { Planning, PlanningCategory, PlanningEvent } from '../../../core/models/planning.model';
import { lastDay, planningDays } from '../../../core/planning/days';
import { dragTo, EventPlace, slotAt } from '../../../core/planning/event-rules';
import { layoutDay } from '../../../core/planning/overlap';
import { PlanningApiService } from '../../../core/services/planning-api.service';
import { ToastService } from '../../../core/services/toast.service';
import { BackIcon } from '../../../shared/components/back-icon/back-icon';
import { CloseIcon } from '../../../shared/components/close-icon/close-icon';
import { FilterIcon } from '../../../shared/components/filter-icon/filter-icon';
import { MoreIcon } from '../../../shared/components/more-icon/more-icon';
import { TimePipe } from '../../../shared/pipes/time.pipe';

const NONE = 'none'; // "Non définie" in the URL

interface FilterOption {
  key: string;
  category?: PlanningCategory;
}

@Component({
  selector: 'app-planning-grid',
  imports: [
    RouterLink,
    RouterOutlet,
    NgTemplateOutlet,
    TranslocoPipe,
    TimePipe,
    CdkMenuTrigger,
    CdkMenu,
    CdkMenuItem,
    CdkDrag,
    CdkConnectedOverlay,
    CdkOverlayOrigin,
    CdkTrapFocus,
    BackIcon,
    CloseIcon,
    FilterIcon,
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
  readonly #injector = inject(Injector);
  readonly #data = toSignal(this.#route.data, { requireSync: true });
  readonly #params = toSignal(this.#route.paramMap, { requireSync: true });
  private readonly filtersButton = viewChild<ElementRef<HTMLButtonElement>>('filtersButton');
  // Loaded by the route resolver, reloaded when a dialog closes
  protected readonly planning = linkedSignal(() => this.#data()['planning'] as Planning);
  readonly #today = new Date().getDay() || 7; // ISO day
  protected readonly dragDelay = { touch: 500, mouse: 0 }; // long press on touch (spec 7.3)
  /** Landing place of the block being dragged, shown live. */
  protected readonly dragging = signal<(EventPlace & { id: string }) | null>(null);
  #justDragged = false;

  constructor() {
    // A mouse drag ends with a click on the block: it must not open the detail
    (inject(ElementRef).nativeElement as HTMLElement).addEventListener(
      'click',
      (event) => {
        if (this.#justDragged) {
          event.preventDefault();
          event.stopPropagation();
        }
      },
      true,
    );
  }

  protected readonly filtersOpen = signal(false);

  /** Filter choices: the categories, then "Non définie" (spec 8). */
  protected readonly filterOptions = computed<FilterOption[]>(() => [
    ...this.planning().categories.map((category) => ({ key: category.id, category })),
    { key: NONE },
  ]);

  /** Active filters from the URL (`;categories=c1,none`), unknown keys left out; none: all shown. */
  protected readonly activeFilters = computed(() => {
    const keys = new Set(this.#params().get('categories')?.split(',') ?? []);
    return this.filterOptions().filter((option) => keys.has(option.key));
  });

  protected readonly days = computed(() => {
    const { firstDay, dayCount, events, categories } = this.planning();
    const byId = new Map(categories.map((category) => [category.id, category]));
    const active = new Set(this.activeFilters().map((option) => option.key));
    // Hidden events leave their room to the others
    const shown = events.filter(
      (event) =>
        !active.size ||
        active.has(event.categoryId && byId.has(event.categoryId) ? event.categoryId : NONE),
    );
    return planningDays(firstDay, dayCount).map((day) => ({
      day,
      today: day === this.#today,
      events: layoutDay(shown.filter((event) => event.day === day)).map((placed) => ({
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

  protected isActive(key: string): boolean {
    return this.activeFilters().some((option) => option.key === key);
  }

  protected toggleFilter(key: string): void {
    const keys = new Set(this.activeFilters().map((option) => option.key));
    if (!keys.delete(key)) {
      keys.add(key);
    }
    const categories = this.filterOptions()
      .filter((option) => keys.has(option.key))
      .map((option) => option.key);
    // One history entry for the grid, not one per checkbox
    this.#router.navigate(['.', categories.length ? { categories: categories.join(',') } : {}], {
      relativeTo: this.#route,
      replaceUrl: true,
    });
  }

  protected removeFilter(key: string): void {
    this.toggleFilter(key);
    // The tag and its button are gone
    afterNextRender(() => this.filtersButton()?.nativeElement.focus(), {
      injector: this.#injector,
    });
  }

  /** Escape gives the focus back to the button; a click elsewhere leaves it where it lands. */
  protected closeFilters(event?: Event): void {
    if (event instanceof MouseEvent) {
      // The button toggles the panel itself
      if (this.filtersButton()?.nativeElement.contains(event.target as Node)) {
        return;
      }
    } else if (event instanceof KeyboardEvent) {
      if (event.key !== 'Escape') {
        return;
      }
      this.filtersButton()?.nativeElement.focus();
    }
    this.filtersOpen.set(false);
  }

  /** Snaps the dragged block to the day columns and 15-minute steps (spec 6.3). */
  protected readonly snap: DragConstrainPosition = (point, ref, rect, pickup) => {
    const event = (ref.data as CdkDrag<PlanningEvent>).data;
    const column = ref.getRootElement().parentElement!;
    const { startMinute, endMinute } = this.planning();
    const grid = {
      columnWidth: column.getBoundingClientRect().width,
      minuteHeight: column.clientHeight / (endMinute - startMinute),
    };
    const days = this.days().map((item) => item.day);
    const offset = { x: point.x - pickup.x - rect.left, y: point.y - pickup.y - rect.top };
    const target = dragTo(event, days, this.planning(), offset, grid);
    this.dragging.set({ id: event.id, ...target });
    return {
      x: rect.left + (days.indexOf(target.day) - days.indexOf(event.day)) * grid.columnWidth,
      y: rect.top + (target.startMinute - event.startMinute) * grid.minuteHeight,
    };
  };

  protected drop({ source }: CdkDragEnd<PlanningEvent>): void {
    const target = this.dragging();
    const event = source.data;
    this.dragging.set(null);
    // The block is drawn at its new place by the data
    source.reset();
    this.#justDragged = true;
    setTimeout(() => (this.#justDragged = false));
    if (
      !target ||
      (target.day === event.day &&
        target.startMinute === event.startMinute &&
        target.endMinute === event.endMinute)
    ) {
      return;
    }
    const { id, ...changes } = target;
    this.planning.update((planning) => ({
      ...planning,
      events: planning.events.map((item) => (item.id === id ? { ...item, ...changes } : item)),
    }));
    this.#api.updateEvent(this.planning().id, id, changes).subscribe({
      error: (error: unknown) => {
        this.#toast.error(error);
        // Back to the saved place
        this.refresh();
      },
    });
  }

  protected refresh(): void {
    this.#api.get(this.planning().id).subscribe({
      next: (planning) => this.planning.set(planning),
      error: (error: unknown) => this.#toast.error(error),
    });
  }
}
