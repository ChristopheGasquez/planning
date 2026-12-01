import { CdkTrapFocus } from '@angular/cdk/a11y';
import { Dialog } from '@angular/cdk/dialog';
import { BreakpointObserver } from '@angular/cdk/layout';
import { CdkConnectedOverlay, CdkOverlayOrigin } from '@angular/cdk/overlay';
import { NgTemplateOutlet } from '@angular/common';
import {
  Component,
  ElementRef,
  inject,
  input,
  output,
  signal,
  TemplateRef,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { TranslocoPipe } from '@jsverse/transloco';

import { PlanningCategory } from '../../../core/models/planning.model';
import { MOBILE } from '../../../core/utils/breakpoints';
import { FilterIcon } from '../../../shared/components/filter-icon/filter-icon';
import { Swatch } from '../../../shared/components/swatch/swatch';

export interface FilterOption {
  key: string;
  category?: PlanningCategory;
}

/** Filter button and its panel; the grid keeps the filters in the URL. */
@Component({
  selector: 'app-grid-filters',
  imports: [
    CdkConnectedOverlay,
    CdkOverlayOrigin,
    CdkTrapFocus,
    NgTemplateOutlet,
    TranslocoPipe,
    FilterIcon,
    Swatch,
  ],
  templateUrl: './grid-filters.html',
})
export class GridFilters {
  readonly #dialog = inject(Dialog);
  readonly #screen = toSignal(inject(BreakpointObserver).observe(MOBILE), { requireSync: true });
  private readonly button = viewChild.required<ElementRef<HTMLButtonElement>>('button');
  private readonly panel = viewChild.required<TemplateRef<unknown>>('panel');

  /** Filter choices: the categories, then "Non définie" (spec 8). */
  readonly options = input.required<FilterOption[]>();
  readonly active = input.required<FilterOption[]>();
  readonly toggled = output<string>();
  protected readonly open = signal(false);

  focusButton(): void {
    this.button().nativeElement.focus();
  }

  protected isActive(key: string): boolean {
    return this.active().some((option) => option.key === key);
  }

  /** Next to the button; on mobile, a panel from the bottom of the screen (spec 7.3). */
  protected toggle(): void {
    if (this.#screen().breakpoints[MOBILE]) {
      this.#dialog.open(this.panel(), {
        ariaLabelledBy: 'grid-filters-title',
        panelClass: 'dialog-pane--sheet',
        // A click does not focus the button in Safari: the focus would go back to the body
        restoreFocus: this.button().nativeElement,
      });
    } else {
      this.open.update((open) => !open);
    }
  }

  /** Escape gives the focus back to the button; a click elsewhere leaves it where it lands. */
  protected close(event?: Event): void {
    if (event instanceof MouseEvent) {
      // The button toggles the panel itself
      if (this.button().nativeElement.contains(event.target as Node)) {
        return;
      }
    } else if (event instanceof KeyboardEvent) {
      if (event.key !== 'Escape') {
        return;
      }
      this.focusButton();
    }
    this.open.set(false);
  }
}
