import { Component } from '@angular/core';

// Plus of the add buttons; the button text carries the meaning
@Component({
  selector: 'app-plus-icon',
  template: `
    <svg
      aria-hidden="true"
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.8"
      stroke-linecap="round">
      <path d="M12 5v14M5 12h14" />
    </svg>
  `,
  host: { class: 'btn-icon' },
})
export class PlusIcon {}
