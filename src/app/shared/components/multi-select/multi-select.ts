import { CdkTrapFocus } from '@angular/cdk/a11y';
import { Dialog, DialogRef } from '@angular/cdk/dialog';
import { BreakpointObserver } from '@angular/cdk/layout';
import { CdkConnectedOverlay, CdkOverlayOrigin } from '@angular/cdk/overlay';
import { NgTemplateOutlet } from '@angular/common';
import {
  Component,
  computed,
  ElementRef,
  inject,
  input,
  signal,
  TemplateRef,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { TranslocoPipe } from '@jsverse/transloco';

import { MOBILE } from '../../../core/utils/breakpoints';
import { ChevronDownIcon } from '../chevron-down-icon/chevron-down-icon';
import { CloseIcon } from '../close-icon/close-icon';

export interface MultiSelectOption<T> {
  value: T;
  /** In the list: "Lundi". */
  label: string;
  /** In the summary of the closed field, if it differs: "lundi" in "Lundi, mercredi". */
  inText?: string;
}

let nextId = 0;

/**
 * Field naming the chosen options, opening a list of checkboxes; on mobile, a panel from the
 * bottom of the screen. Value: the chosen values, in the order of `options`.
 */
@Component({
  selector: 'app-multi-select',
  imports: [
    CdkConnectedOverlay,
    CdkOverlayOrigin,
    CdkTrapFocus,
    NgTemplateOutlet,
    TranslocoPipe,
    ChevronDownIcon,
    CloseIcon,
  ],
  templateUrl: './multi-select.html',
  styleUrl: './multi-select.scss',
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: MultiSelect, multi: true }],
})
export class MultiSelect<T> implements ControlValueAccessor {
  readonly #dialog = inject(Dialog);
  readonly #screen = toSignal(inject(BreakpointObserver).observe(MOBILE), { requireSync: true });
  private readonly button = viewChild.required<ElementRef<HTMLButtonElement>>('button');
  private readonly panel = viewChild.required<TemplateRef<unknown>>('panel');
  #sheet?: DialogRef;
  #onChange: (values: T[]) => void = () => undefined;
  #onTouched: () => void = () => undefined;

  /** In display order. */
  readonly options = input.required<MultiSelectOption<T>[]>();
  /** Id of the field label. */
  readonly labelId = input.required<string>();
  /** Title of the list. */
  readonly title = input.required<string>();
  /** Shown while nothing is chosen. */
  readonly placeholder = input.required<string>();

  protected readonly id = `multi-select-${nextId++}`;
  protected readonly open = signal(false);
  protected readonly disabled = signal(false);
  readonly #values = signal<T[]>([]);
  /** In the order of the options, whatever the order of the value set by the form. */
  protected readonly chosen = computed(() =>
    this.options().filter((option) => this.#values().includes(option.value)),
  );
  protected readonly summary = computed(() =>
    this.chosen()
      .map((option) => option.inText ?? option.label)
      .join(', '),
  );

  writeValue(values: T[] | null): void {
    this.#values.set(values ?? []);
  }

  registerOnChange(fn: (values: T[]) => void): void {
    this.#onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.#onTouched = fn;
  }

  setDisabledState(disabled: boolean): void {
    this.disabled.set(disabled);
  }

  protected isChosen(option: MultiSelectOption<T>): boolean {
    return this.#values().includes(option.value);
  }

  protected toggleOption(option: MultiSelectOption<T>): void {
    const values = new Set(this.#values());
    if (!values.delete(option.value)) {
      values.add(option.value);
    }
    this.#values.set([...values]);
    this.#onChange(this.chosen().map((item) => item.value));
  }

  /** Below the field; on mobile, a panel from the bottom of the screen (spec 7.3). */
  protected toggle(): void {
    if (this.#screen().breakpoints[MOBILE]) {
      this.#sheet = this.#dialog.open(this.panel(), {
        ariaLabelledBy: `${this.id}-title`,
        panelClass: 'dialog-pane--sheet',
        // A click does not focus the button in Safari: the focus would go back to the body
        restoreFocus: this.button().nativeElement,
      });
      this.#sheet.closed.subscribe(() => {
        this.#sheet = undefined;
        this.#onTouched();
      });
    } else if (this.open()) {
      this.#close();
    } else {
      this.open.set(true);
    }
  }

  /** The close button of the list: the focus goes back to the field. */
  protected closeList(): void {
    if (this.#sheet) {
      this.#sheet.close();
      return;
    }
    this.#close();
    this.button().nativeElement.focus();
  }

  /** Escape gives the focus back to the field; a click elsewhere leaves it where it lands. */
  protected closeFromOverlay(event: Event): void {
    if (event instanceof MouseEvent) {
      // The field toggles the list itself
      if (!this.button().nativeElement.contains(event.target as Node)) {
        this.#close();
      }
    } else if (event instanceof KeyboardEvent && event.key === 'Escape') {
      this.closeList();
    }
  }

  #close(): void {
    this.open.set(false);
    this.#onTouched();
  }
}
