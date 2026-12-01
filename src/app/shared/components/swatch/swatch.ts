import { Component, input } from '@angular/core';

import { CategoryColor } from '../../../core/models/planning.model';

// Tint dot of a category; without a color, "Non définie"
@Component({
  selector: 'app-swatch',
  template: '',
  host: {
    class: 'swatch',
    '[class.swatch--nd]': '!color()',
    '[style.--pla-cat]': "color() ? 'var(--pla-color-cat-' + color() + ')' : null",
  },
})
export class Swatch {
  readonly color = input<CategoryColor>();
}
