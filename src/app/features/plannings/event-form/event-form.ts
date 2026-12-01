import { DialogRef } from '@angular/cdk/dialog';
import { CdkMenu, CdkMenuItemRadio, CdkMenuTrigger } from '@angular/cdk/menu';
import { afterNextRender, Component, ElementRef, inject, signal, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { finalize, map, startWith } from 'rxjs/operators';

import { PLANNING_LIMITS } from '../../../core/models/planning.constants';
import {
  EventDraft,
  Planning,
  PlanningEvent,
  TimeRange,
} from '../../../core/models/planning.model';
import { planningDays } from '../../../core/planning/days';
import { slotAt } from '../../../core/planning/event-rules';
import { formatDuration, fromTimeInput, toTimeInput } from '../../../core/planning/time';
import { PlanningApiService } from '../../../core/services/planning-api.service';
import { ToastService } from '../../../core/services/toast.service';
import { applyValidationErrors } from '../../../core/utils/api-error';
import { controlError, requiredText, timeRange, withinRange } from '../../../core/utils/form';
import { ChevronDownIcon } from '../../../shared/components/chevron-down-icon/chevron-down-icon';
import { CloseIcon } from '../../../shared/components/close-icon/close-icon';
import { Swatch } from '../../../shared/components/swatch/swatch';
import { TimePipe } from '../../../shared/pipes/time.pipe';
import { FormMode } from '../form-mode';

@Component({
  selector: 'app-event-form',
  imports: [
    ReactiveFormsModule,
    TranslocoPipe,
    TimePipe,
    CdkMenuTrigger,
    CdkMenu,
    CdkMenuItemRadio,
    CloseIcon,
    ChevronDownIcon,
    Swatch,
  ],
  templateUrl: './event-form.html',
  styleUrl: './event-form.scss',
  host: { class: 'dialog dialog--wide' },
})
export class EventForm {
  readonly #route = inject(ActivatedRoute);
  readonly #router = inject(Router);
  readonly #api = inject(PlanningApiService);
  readonly #toast = inject(ToastService);
  readonly #transloco = inject(TranslocoService);
  readonly #dialogRef = inject(DialogRef);
  private readonly titleInput = viewChild<ElementRef<HTMLInputElement>>('titleInput');

  // Fresh planning, loaded by the route resolver
  readonly #planning = this.#route.snapshot.data['planning'] as Planning;
  readonly #eventId = this.#route.snapshot.paramMap.get('eventId');
  readonly #from = this.#route.snapshot.queryParamMap.get('from');
  protected readonly mode: FormMode = this.#eventId ? 'edit' : this.#from ? 'duplicate' : 'create';

  protected readonly days = planningDays(this.#planning.firstDay, this.#planning.dayCount);
  protected readonly categories = this.#planning.categories;
  protected readonly range: TimeRange = this.#planning;
  protected readonly controlError = controlError;
  protected readonly saving = signal(false);

  protected readonly form = new FormGroup(
    {
      title: new FormControl('', {
        nonNullable: true,
        validators: [requiredText, Validators.maxLength(PLANNING_LIMITS.eventTitleMaxLength)],
      }),
      day: new FormControl(this.days[0], { nonNullable: true }),
      startTime: new FormControl('', { nonNullable: true, validators: Validators.required }),
      endTime: new FormControl('', { nonNullable: true, validators: Validators.required }),
      categoryId: new FormControl<string | null>(null),
      location: new FormControl('', {
        nonNullable: true,
        validators: Validators.maxLength(PLANNING_LIMITS.eventLocationMaxLength),
      }),
      description: new FormControl('', {
        nonNullable: true,
        validators: Validators.maxLength(PLANNING_LIMITS.eventDescriptionMaxLength),
      }),
    },
    { validators: [timeRange, withinRange(this.#planning)] },
  );

  /** Shown next to the end (spec 5.2); none while the times are invalid. */
  protected readonly duration = toSignal(
    this.form.valueChanges.pipe(
      startWith(null),
      map(() => {
        const { startTime, endTime } = this.form.getRawValue();
        if (!startTime || !endTime || this.form.hasError('timeRange')) {
          return null;
        }
        const minutes = fromTimeInput(endTime, true) - fromTimeInput(startTime);
        return formatDuration(minutes, this.#transloco.getActiveLang());
      }),
    ),
    { requireSync: true },
  );

  /** Chosen category; none (or an unknown one) is "Non définie". */
  protected readonly category = toSignal(
    this.form.controls.categoryId.valueChanges.pipe(
      startWith(null),
      map(() => this.categories.find((item) => item.id === this.form.controls.categoryId.value)),
    ),
    { requireSync: true },
  );

  constructor() {
    const sourceId = this.#eventId ?? this.#from;
    const source = this.#planning.events.find((event) => event.id === sourceId);
    this.form.patchValue(source ? this.#values(source) : this.#slot());
    afterNextRender(() => this.titleInput()?.nativeElement.focus());
  }

  protected close(): void {
    this.#dialogRef.close();
  }

  protected setCategory(id: string | null): void {
    this.form.controls.categoryId.setValue(id);
    this.form.controls.categoryId.markAsDirty();
  }

  protected save(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      return;
    }
    const draft = this.#draft();
    const request = this.#eventId
      ? this.#api.updateEvent(this.#planning.id, this.#eventId, draft)
      : this.#api.createEvent(this.#planning.id, draft);
    this.saving.set(true);
    request.pipe(finalize(() => this.saving.set(false))).subscribe({
      next: () => {
        this.#toast.show(`eventForm.saved.${this.mode}`);
        this.#closeShowing(draft.categoryId);
      },
      error: (error: unknown) => {
        if (!applyValidationErrors(this.form, error)) {
          this.#toast.error(error);
        }
      },
    });
  }

  /**
   * Back to the grid; filters that would hide the saved event get its category (spec 8): it shows,
   * and its tag can be removed.
   */
  #closeShowing(categoryId: string | null): void {
    const grid = this.#route.parent!;
    const keys = [...this.#planning.categories.map((category) => category.id), 'none'];
    const active = new Set(grid.snapshot.paramMap.get('categories')?.split(','));
    const key = categoryId && keys.includes(categoryId) ? categoryId : 'none';
    // No known filter: everything shows
    if (!keys.some((item) => active.has(item)) || active.has(key)) {
      this.#dialogRef.close();
      return;
    }
    // In the filter menu order, like the grid writes them; leaving the route closes the dialog
    const categories = keys.filter((item) => active.has(item) || item === key).join(',');
    this.#router.navigate(['.', { categories }], { relativeTo: grid });
  }

  /** Slot of the clicked cell (spec 6.1); a URL out of the planning falls back to its start. */
  #slot() {
    const query = this.#route.snapshot.queryParamMap;
    const day = Number(query.get('day'));
    const start = Number(query.get('start'));
    const inRange =
      Number.isInteger(start) && start >= this.range.startMinute && start < this.range.endMinute;
    const { startMinute, endMinute } = slotAt(inRange ? start : this.range.startMinute, this.range);
    return {
      day: this.days.includes(day) ? day : this.days[0],
      startTime: toTimeInput(startMinute),
      endTime: toTimeInput(endMinute),
    };
  }

  #values(event: PlanningEvent) {
    return {
      title: event.title,
      day: event.days[0],
      startTime: toTimeInput(event.startMinute),
      endTime: toTimeInput(event.endMinute),
      categoryId: event.categoryId,
      location: event.location ?? '',
      description: event.description ?? '',
    };
  }

  #draft(): EventDraft {
    const value = this.form.getRawValue();
    return {
      title: value.title.trim(),
      days: [value.day],
      startMinute: fromTimeInput(value.startTime),
      endMinute: fromTimeInput(value.endTime, true),
      categoryId: value.categoryId,
      // Empty optional fields are cleared
      location: value.location.trim() || null,
      description: value.description.trim() || null,
    };
  }
}
