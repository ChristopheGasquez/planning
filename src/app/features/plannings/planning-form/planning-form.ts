import { CdkMenu, CdkMenuItemRadio, CdkMenuTrigger } from '@angular/cdk/menu';
import { Dialog, DialogRef } from '@angular/cdk/dialog';
import {
  afterNextRender,
  Component,
  ElementRef,
  inject,
  Injector,
  signal,
  viewChild,
  viewChildren,
} from '@angular/core';
import { FormArray, FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { Observable, of } from 'rxjs';
import { filter, finalize, map, switchMap, take } from 'rxjs/operators';

import { PLANNING_LIMITS } from '../../../core/models/planning.constants';
import {
  CategoryColor,
  CategoryDraft,
  Planning,
  PlanningDraft,
} from '../../../core/models/planning.model';
import { dayCountBetween, lastDay } from '../../../core/planning/days';
import {
  copyRequest,
  createRequest,
  hasImpacts,
  structureImpacts,
} from '../../../core/planning/structure-impacts';
import { fromTimeInput, toTimeInput } from '../../../core/planning/time';
import { PlanningApiService } from '../../../core/services/planning-api.service';
import { ToastService } from '../../../core/services/toast.service';
import { applyValidationErrors } from '../../../core/utils/api-error';
import { controlError, requiredText, timeRange } from '../../../core/utils/form';
import { CloseIcon } from '../../../shared/components/close-icon/close-icon';
import { PlusIcon } from '../../../shared/components/plus-icon/plus-icon';
import { Swatch } from '../../../shared/components/swatch/swatch';
import { FormMode } from '../form-mode';
import { SaveAlert, SaveAlertData } from '../save-alert/save-alert';

type CategoryGroup = FormGroup<{
  id: FormControl<string | undefined>;
  name: FormControl<string>;
  color: FormControl<CategoryColor>;
}>;

const COLORS: CategoryColor[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
// The first five hues: the grays and the others stay for the categories added after
const DEFAULT_COLORS = COLORS.slice(0, 5);

@Component({
  selector: 'app-planning-form',
  imports: [
    ReactiveFormsModule,
    TranslocoPipe,
    CdkMenuTrigger,
    CdkMenu,
    CdkMenuItemRadio,
    CloseIcon,
    PlusIcon,
    Swatch,
  ],
  templateUrl: './planning-form.html',
  styleUrl: './planning-form.scss',
  host: { class: 'dialog dialog--wide' },
})
export class PlanningForm {
  readonly #route = inject(ActivatedRoute);
  readonly #api = inject(PlanningApiService);
  readonly #toast = inject(ToastService);
  readonly #transloco = inject(TranslocoService);
  readonly #dialogRef = inject(DialogRef);
  readonly #dialog = inject(Dialog);
  readonly #router = inject(Router);
  readonly #injector = inject(Injector);
  private readonly addCategoryButton =
    viewChild<ElementRef<HTMLButtonElement>>('addCategoryButton');
  private readonly categoryNames = viewChildren<ElementRef<HTMLInputElement>>('categoryNameInput');
  private readonly nameInput = viewChild<ElementRef<HTMLInputElement>>('nameInput');

  protected readonly mode = this.#route.snapshot.data['mode'] as FormMode;
  readonly #id = this.#route.snapshot.paramMap.get('id');
  readonly #withEvents = this.#route.snapshot.queryParamMap.get('events') === 'true';
  // Planning edited or copied, loaded by the route resolver
  readonly #source = this.#route.snapshot.data['planning'] as Planning | undefined;

  protected readonly days = [1, 2, 3, 4, 5, 6, 7];
  protected readonly colors = COLORS;
  protected readonly maxCategories = PLANNING_LIMITS.maxCategoriesPerPlanning;
  protected readonly controlError = controlError;
  protected readonly ready = signal(false);
  protected readonly saving = signal(false);

  protected readonly form = new FormGroup(
    {
      name: new FormControl('', {
        nonNullable: true,
        validators: [requiredText, Validators.maxLength(PLANNING_LIMITS.nameMaxLength)],
      }),
      firstDay: new FormControl(1, { nonNullable: true }),
      lastDay: new FormControl(5, { nonNullable: true }),
      startTime: new FormControl('08:00', { nonNullable: true, validators: Validators.required }),
      endTime: new FormControl('18:00', { nonNullable: true, validators: Validators.required }),
      categories: new FormArray<CategoryGroup>([]),
    },
    { validators: timeRange },
  );

  protected get categories(): FormArray<CategoryGroup> {
    return this.form.controls.categories;
  }

  constructor() {
    // Default names and "Copie de …" are translated: on a deep link the translations may not be loaded yet
    this.#transloco
      .selectTranslation()
      .pipe(take(1))
      .subscribe(() => {
        if (this.#source) {
          this.#fill(this.#source);
        } else {
          // Default categories: one per tint, named after it (spec 4.2)
          DEFAULT_COLORS.forEach((color) =>
            this.categories.push(this.#category({ name: this.#colorName(color), color })),
          );
        }
        this.ready.set(true);
        // Fields appear once ready: the dialog's own autofocus has already run
        afterNextRender(() => this.nameInput()?.nativeElement.focus(), {
          injector: this.#injector,
        });
      });
  }

  protected addCategory(): void {
    const color = this.#nextColor();
    this.categories.push(this.#category({ name: this.#colorName(color), color }));
    // Named after its tint, selected: typing renames it; the add button kept in view below it
    afterNextRender(
      () => {
        const name = this.categoryNames().at(-1)?.nativeElement;
        name?.focus({ preventScroll: true });
        name?.select();
        this.addCategoryButton()?.nativeElement.scrollIntoView({ block: 'nearest' });
      },
      { injector: this.#injector },
    );
  }

  protected removeCategory(index: number): void {
    this.categories.removeAt(index);
  }

  protected setColor(index: number, color: CategoryColor): void {
    this.categories.at(index).controls.color.setValue(color);
  }

  protected close(): void {
    this.#dialogRef.close();
  }

  protected save(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      return;
    }
    const draft = this.#draft();
    this.#confirmImpacts(draft)
      .pipe(
        filter(Boolean),
        switchMap(() => {
          this.saving.set(true);
          return this.#request(draft).pipe(finalize(() => this.saving.set(false)));
        }),
      )
      .subscribe({
        next: (saved) => {
          this.#toast.show(`planningForm.saved.${this.mode}`);
          if (this.mode === 'create') {
            // Leaving the list route closes the dialog
            this.#router.navigate(['/plannings', saved.id]);
          } else {
            this.#dialogRef.close();
          }
        },
        error: (error: unknown) => {
          if (!applyValidationErrors(this.form, error)) {
            this.#toast.error(error);
          }
        },
      });
  }

  /** Save alert (spec 2.6): only when the save removes or cuts something. */
  #confirmImpacts(draft: PlanningDraft): Observable<boolean> {
    const source = this.#source;
    if (!source || (this.mode === 'duplicate' && !this.#withEvents)) {
      return of(true);
    }
    const impacts = structureImpacts(source, draft);
    // A copy leaves the original categories untouched: nothing to confirm about them
    if (this.mode === 'duplicate') {
      impacts.removedCategories = [];
    }
    if (!hasImpacts(impacts)) {
      return of(true);
    }
    return this.#dialog
      .open<boolean>(SaveAlert, {
        data: { impacts, draft } satisfies SaveAlertData,
        role: 'alertdialog',
        ariaLabelledBy: 'save-alert-title',
      })
      .closed.pipe(map((confirmed) => confirmed === true));
  }

  #request(draft: PlanningDraft): Observable<Planning> {
    if (this.mode === 'edit') {
      return this.#api.update(this.#id!, draft);
    }
    return this.#api.create(
      this.mode === 'duplicate'
        ? copyRequest(this.#source!, draft, this.#withEvents)
        : createRequest(draft),
    );
  }

  #fill(planning: Planning): void {
    this.form.patchValue({
      name:
        this.mode === 'duplicate'
          ? this.#transloco.translate('planningForm.copyName', { name: planning.name })
          : planning.name,
      firstDay: planning.firstDay,
      lastDay: lastDay(planning.firstDay, planning.dayCount),
      startTime: toTimeInput(planning.startMinute),
      endTime: toTimeInput(planning.endMinute),
    });
    planning.categories.forEach((category) => this.categories.push(this.#category(category)));
  }

  #category({ id, name, color }: CategoryDraft): CategoryGroup {
    return new FormGroup({
      id: new FormControl(id, { nonNullable: true }),
      name: new FormControl(name, {
        nonNullable: true,
        validators: [requiredText, Validators.maxLength(PLANNING_LIMITS.categoryNameMaxLength)],
      }),
      color: new FormControl(color, { nonNullable: true }),
    });
  }

  /** Least used tint, palette order first: no tint comes twice before every tint is used. */
  #nextColor(): CategoryColor {
    const colors = this.categories.getRawValue().map((category) => category.color);
    const uses = (color: CategoryColor) => colors.filter((used) => used === color).length;
    return COLORS.reduce((best, color) => (uses(color) < uses(best) ? color : best));
  }

  #colorName(color: CategoryColor): string {
    return this.#transloco.translate(`planningForm.colors.${color}`);
  }

  #draft(): PlanningDraft {
    const value = this.form.getRawValue();
    return {
      name: value.name.trim(),
      firstDay: value.firstDay,
      dayCount: dayCountBetween(value.firstDay, value.lastDay),
      startMinute: fromTimeInput(value.startTime),
      endMinute: fromTimeInput(value.endTime, true),
      // A category without id is created by the API
      categories: value.categories.map(({ id, name, color }) =>
        id ? { id, name: name.trim(), color } : { name: name.trim(), color },
      ),
    };
  }
}
