import { CdkDrag, CdkDragEnd, DragConstrainPosition, DragRef } from '@angular/cdk/drag-drop';
import { CdkMenu, CdkMenuItem, CdkMenuTrigger } from '@angular/cdk/menu';
import { BreakpointObserver } from '@angular/cdk/layout';
import {
  afterNextRender,
  afterRenderEffect,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  Injector,
  linkedSignal,
  signal,
  untracked,
  viewChild,
  viewChildren,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink, RouterOutlet } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';

import { EventDraft, Planning, PlanningEvent } from '../../../core/models/planning.model';
import { firstShownIndex, lastDay, planningDays } from '../../../core/planning/days';
import { dragTo, edgeScroll, EventPlace, Point, slotAt } from '../../../core/planning/event-rules';
import { layoutDay } from '../../../core/planning/overlap';
import { PageTitleStrategy } from '../../../core/services/page-title.strategy';
import { PlanningApiService } from '../../../core/services/planning-api.service';
import { ToastService } from '../../../core/services/toast.service';
import { MOBILE, TABLET } from '../../../core/utils/breakpoints';
import { BackIcon } from '../../../shared/components/back-icon/back-icon';
import { CloseIcon } from '../../../shared/components/close-icon/close-icon';
import { MoreIcon } from '../../../shared/components/more-icon/more-icon';
import { Swatch } from '../../../shared/components/swatch/swatch';
import { TimePipe } from '../../../shared/pipes/time.pipe';
import { FilterOption, GridFilters } from '../grid-filters/grid-filters';

const NONE = 'none'; // "Non définie" in the URL
/** Pause of the dragged block at an edge before each scroll step (a day or an hour). */
const EDGE_DELAY = 400;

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
    CdkDrag,
    BackIcon,
    CloseIcon,
    MoreIcon,
    GridFilters,
    Swatch,
  ],
  templateUrl: './planning-grid.html',
  styleUrl: './planning-grid.scss',
})
export class PlanningGrid {
  readonly #api = inject(PlanningApiService);
  readonly #toast = inject(ToastService);
  readonly #transloco = inject(TranslocoService);
  readonly #router = inject(Router);
  readonly #route = inject(ActivatedRoute);
  readonly #injector = inject(Injector);
  readonly #destroyRef = inject(DestroyRef);
  readonly #pageTitle = inject(PageTitleStrategy);
  readonly #data = toSignal(this.#route.data, { requireSync: true });
  readonly #params = toSignal(this.#route.paramMap, { requireSync: true });
  private readonly filters = viewChild.required(GridFilters);
  private readonly frame = viewChild.required<ElementRef<HTMLElement>>('frame');
  private readonly body = viewChild.required<ElementRef<HTMLElement>>('body');
  private readonly dayHeads = viewChildren<ElementRef<HTMLElement>>('dayHead');
  readonly #screen = toSignal(inject(BreakpointObserver).observe([MOBILE, TABLET]), {
    requireSync: true,
  });
  // Loaded by the route resolver, reloaded when a dialog closes
  protected readonly planning = linkedSignal(() => this.#data()['planning'] as Planning);
  readonly #today = new Date().getDay() || 7; // ISO day
  protected readonly dragDelay = { touch: 400, mouse: 0 }; // long press on touch (spec 7.3)
  /** Lowest block showing a title line: 15 px at line-height 1.15, padding and border included. */
  protected readonly minBlockHeight = 22;
  /** Height of the hours, measured: it follows the window. */
  readonly #bodyHeight = signal(0);
  /** Hour height on paper: 15 minutes take a title line, never smaller than on screen. */
  protected readonly printHourHeight = computed(() => {
    const { startMinute, endMinute } = this.planning();
    const screen = (this.#bodyHeight() * 60) / (endMinute - startMinute);
    return Math.max(this.minBlockHeight * 4, screen);
  });
  /** Landing place of the block being dragged (event `id`, from day `from`), shown live. */
  protected readonly dragging = signal<(EventPlace & { id: string; from: number }) | null>(null);
  /**
   * Block lifted at the end of the long press on touch, before it moves: the CDK starts the drag
   * on the first move only.
   */
  protected readonly ready = signal<Block | null>(null);
  #pressTimer?: ReturnType<typeof setTimeout>;
  #justDragged = false;
  /** Drag in progress: last pointer, scroll positions at its start, edge scrolling. */
  #drag: {
    move?: { point: Point; ref: DragRef; rect: DOMRect; pickup: Point };
    scroller: HTMLElement | null;
    start: Point;
    direction: Point;
    timer?: ReturnType<typeof setInterval>;
    stop: () => void;
  } | null = null;
  /** Days that fit the frame: 1 on mobile, 3 on tablet, else the whole planning. */
  protected readonly visible = computed(() => {
    const count = this.planning().dayCount;
    const { breakpoints } = this.#screen();
    return Math.min(count, breakpoints[MOBILE] ? 1 : breakpoints[TABLET] ? 3 : count);
  });
  /** Index of the first day in view. */
  protected readonly shown = signal(0);

  constructor() {
    effect(() => this.#pageTitle.planningName.set(this.planning().name));
    this.#destroyRef.onDestroy(() => this.#pageTitle.planningName.set(null));
    const host = inject(ElementRef).nativeElement as HTMLElement;
    // A mouse drag ends with a click on the block: it must not open the detail
    host.addEventListener(
      'click',
      (event) => {
        if (this.#justDragged) {
          event.preventDefault();
          event.stopPropagation();
        }
      },
      true,
    );
    // On touch, a long press on a day starts a drag: no context menu (Android); the mouse keeps it
    let pointer = '';
    host.addEventListener('pointerdown', (event) => (pointer = event.pointerType));
    host.addEventListener('contextmenu', (event) => {
      if (pointer === 'touch' && (event.target as Element).closest('.grid__column')) {
        event.preventDefault();
      }
    });
    // Not a template listener: a scroll runs change detection only when the day in view changes
    afterNextRender(() => {
      const frame = this.frame().nativeElement;
      frame.addEventListener(
        'scroll',
        () => {
          const width = this.#columnWidth();
          if (width) {
            this.shown.set(Math.round(frame.scrollLeft / width));
          }
        },
        { passive: true },
      );
      const observer = new ResizeObserver(([entry]) =>
        this.#bodyHeight.set(entry.contentRect.height),
      );
      observer.observe(this.body().nativeElement);
      this.#destroyRef.onDestroy(() => observer.disconnect());
    });
    this.#destroyRef.onDestroy(() => this.#drag?.stop());
    // Opens on today or the first day (spec 7.3), again when the number of visible days changes
    afterRenderEffect(() => {
      const visible = this.visible();
      untracked(() => this.showDay(this.#today, visible, 'instant'));
    });
  }

  /**
   * Brings a day into view, centered among the visible ones; 'auto' is smooth unless reduced
   * motion.
   */
  protected showDay(
    day: number,
    visible = this.visible(),
    behavior: ScrollBehavior = 'auto',
  ): void {
    const days = this.days().map((item) => item.day);
    const index = firstShownIndex(days, day, visible);
    this.frame().nativeElement.scrollTo({ left: index * this.#columnWidth(), behavior });
    this.shown.set(index);
  }

  /** The tabs of the visible days are all current. */
  protected inView(index: number): boolean {
    return index >= this.shown() && index < this.shown() + this.visible();
  }

  #columnWidth(): number {
    return this.dayHeads()[0]?.nativeElement.getBoundingClientRect().width ?? 0;
  }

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

  /** Duration drawn at the lowest block height: a shorter event is drawn taller. */
  readonly #minDuration = computed(() => {
    const { startMinute, endMinute } = this.planning();
    const height = this.#bodyHeight();
    return height ? (this.minBlockHeight * (endMinute - startMinute)) / height : 0;
  });

  protected readonly days = computed(() => {
    const { firstDay, dayCount, events, categories, endMinute } = this.planning();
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
      events: layoutDay(
        shown.filter((event) => event.days.includes(day)),
        this.#minDuration(),
        endMinute,
      ).map((placed) => ({
        ...placed,
        day,
        // An unknown category is "Non définie" as well
        category: placed.event.categoryId ? byId.get(placed.event.categoryId) : undefined,
      })),
    }));
  });

  /** Legend on paper: the categories of the shown events, in the planning order, then "Non définie". */
  protected readonly legend = computed(() => {
    const keys = new Set(
      this.days().flatMap((column) => column.events.map((placed) => placed.category?.id ?? NONE)),
    );
    return this.filterOptions().filter((option) => keys.has(option.key));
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

  protected print(): void {
    window.print();
  }

  /** Top of a block, in %: a block drawn taller is moved up to stay in the range. */
  protected top(event: PlanningEvent): number {
    const start = Math.min(event.startMinute, this.planning().endMinute - this.#minDuration());
    return this.offset(start);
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
    afterNextRender(() => this.filters().focusButton(), { injector: this.#injector });
  }

  /** Snaps the dragged block to the day columns and 15-minute steps (spec 6.3). */
  protected readonly snap: DragConstrainPosition = (point, ref, rect, pickup) => {
    if (this.#drag) {
      this.#drag.move = { point, ref, rect, pickup };
      this.#edge(point, { x: rect.left + pickup.x, y: rect.top + pickup.y });
    }
    return this.#place(point, ref, rect, pickup);
  };

  /**
   * Landing place of the block under the pointer. The block moves with the scrolled grid: a scroll
   * since the drag start adds to the pointer move.
   */
  #place(point: Point, ref: DragRef, rect: DOMRect, pickup: Point): Point {
    const { event, day } = (ref.data as CdkDrag<Block>).data;
    const column = ref.getRootElement().parentElement!;
    const { startMinute, endMinute } = this.planning();
    const grid = {
      columnWidth: column.getBoundingClientRect().width,
      minuteHeight: column.clientHeight / (endMinute - startMinute),
    };
    const days = this.days().map((item) => item.day);
    const scrolled = this.#scrolled();
    const offset = {
      x: point.x - pickup.x - rect.left + scrolled.x,
      y: point.y - pickup.y - rect.top + scrolled.y,
    };
    const target = dragTo({ ...event, day }, days, this.planning(), offset, grid);
    this.dragging.set({ id: event.id, from: day, ...target });
    return {
      x: rect.left + (days.indexOf(target.day) - days.indexOf(day)) * grid.columnWidth,
      y: rect.top + (target.startMinute - event.startMinute) * grid.minuteHeight,
    };
  }

  /** Scroll of the frame (days) and of its scrolling parent (hours) since the drag start. */
  #scrolled(): Point {
    if (!this.#drag) {
      return { x: 0, y: 0 };
    }
    const { scroller, start } = this.#drag;
    return {
      x: this.frame().nativeElement.scrollLeft - start.x,
      y: (scroller?.scrollTop ?? 0) - start.y,
    };
  }

  /** Days and hours out of view: the frame and its scrolling parent follow the dragged block. */
  protected startDrag(): void {
    const frame = this.frame().nativeElement;
    const scroller = scrollParent(frame);
    // The CDK places the block on pointer moves only: after a scroll, it is placed here
    const follow = () => {
      const move = this.#drag?.move;
      if (move) {
        const { x, y } = this.#place(move.point, move.ref, move.rect, move.pickup);
        const left = Math.round(x - move.rect.left);
        const top = Math.round(y - move.rect.top);
        // Same transform as the CDK, which takes over on the next move
        move.ref.getRootElement().style.transform = `translate3d(${left}px, ${top}px, 0)`;
      }
    };
    frame.addEventListener('scroll', follow, { passive: true });
    scroller?.addEventListener('scroll', follow, { passive: true });
    this.#drag = {
      scroller,
      start: { x: frame.scrollLeft, y: scroller?.scrollTop ?? 0 },
      direction: { x: 0, y: 0 },
      stop: () => {
        clearInterval(this.#drag?.timer);
        frame.removeEventListener('scroll', follow);
        scroller?.removeEventListener('scroll', follow);
        this.#drag = null;
      },
    };
  }

  /** Scrolls a day or an hour each pause of the pointer at an edge, toward it. */
  #edge(point: Point, from: Point): void {
    const drag = this.#drag!;
    const frame = this.frame().nativeElement;
    const hours = frame.querySelector('.grid__hours')!.getBoundingClientRect();
    const bounds = frame.getBoundingClientRect();
    const view = drag.scroller?.getBoundingClientRect() ?? bounds;
    const direction = edgeScroll(point, from, {
      left: hours.right, // the sticky hours cover the left of the frame
      right: bounds.right,
      top: view.top,
      bottom: view.bottom,
    });
    if (direction.x === drag.direction.x && direction.y === drag.direction.y) {
      return;
    }
    clearInterval(drag.timer);
    drag.direction = direction;
    if (!direction.x && !direction.y) {
      return;
    }
    const { startMinute, endMinute } = this.planning();
    const hourHeight = (hours.height / (endMinute - startMinute)) * 60;
    const behavior = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth';
    drag.timer = setInterval(() => {
      frame.scrollBy({ left: direction.x * this.#columnWidth(), behavior });
      drag.scroller?.scrollBy({ top: direction.y * hourHeight, behavior });
    }, EDGE_DELAY);
  }

  protected press(event: PointerEvent, block: Block): void {
    if (event.pointerType === 'touch') {
      clearTimeout(this.#pressTimer);
      this.#pressTimer = setTimeout(() => this.ready.set(block), this.dragDelay.touch);
    }
  }

  /** Lifted finger, or a touch taken over by the browser to scroll (pointercancel). */
  protected release(): void {
    clearTimeout(this.#pressTimer);
    this.ready.set(null);
  }

  protected drop({ source }: CdkDragEnd<Block>): void {
    this.#drag?.stop();
    const target = this.dragging();
    const { event, day } = source.data;
    this.dragging.set(null);
    // The block is drawn at its new place by the data
    source.reset();
    this.#justDragged = true;
    setTimeout(() => (this.#justDragged = false));
    if (
      !target ||
      (target.day === day &&
        target.startMinute === event.startMinute &&
        target.endMinute === event.endMinute)
    ) {
      return;
    }
    const { id, day: to, startMinute, endMinute } = target;
    const changes = { days: [to], startMinute, endMinute };
    if (event.days.length > 1) {
      this.#detach(event, day, changes);
      return;
    }
    // An event of one day: its day is replaced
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

  /**
   * A block of a series leaves it (spec 6.3): drawn at once as an event of its own, then replaced
   * by the saved series and event.
   */
  #detach(
    series: PlanningEvent,
    day: number,
    place: Pick<EventDraft, 'days' | 'startMinute' | 'endMinute'>,
  ): void {
    const { title, categoryId, location, description } = series;
    const event: EventDraft = { title, categoryId, location, description, ...place };
    const pending = { ...series, ...place, id: `${series.id}:${day}` };
    this.#replace(
      [series.id],
      [{ ...series, days: series.days.filter((item) => item !== day) }, pending],
    );
    this.#api.detachEvent(this.planning().id, series.id, { day, event }).subscribe({
      next: (saved) => {
        this.#replace([series.id, pending.id], [saved.series, saved.event]);
        this.#toast.show('grid.detached', {
          title,
          day: this.#transloco.translate(`daysInText.${day}`),
        });
      },
      error: (error: unknown) => {
        this.#toast.error(error);
        // Back to the saved series
        this.refresh();
      },
    });
  }

  /** Swaps the events of `ids` for `events`. */
  #replace(ids: string[], events: PlanningEvent[]): void {
    this.planning.update((planning) => ({
      ...planning,
      events: [...planning.events.filter((item) => !ids.includes(item.id)), ...events],
    }));
  }

  protected refresh(): void {
    this.#api.get(this.planning().id).subscribe({
      next: (planning) => this.planning.set(planning),
      error: (error: unknown) => this.#toast.error(error),
    });
  }
}

/** An event on one of its days: a series draws a block in each of its days. */
interface Block {
  event: PlanningEvent;
  day: number;
}

/** First scrolling ancestor; the frame itself scrolls only horizontally. */
function scrollParent(element: HTMLElement): HTMLElement | null {
  for (let parent = element.parentElement; parent; parent = parent.parentElement) {
    if (/auto|scroll/.test(getComputedStyle(parent).overflowY)) {
      return parent;
    }
  }
  return null;
}
