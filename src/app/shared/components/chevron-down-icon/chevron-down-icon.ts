import { Component } from '@angular/core';

// Arrow of a field that opens a list; the field carries the meaning
@Component({
  selector: 'app-chevron-down-icon',
  template: `
    <svg
      aria-hidden="true"
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.8"
      stroke-linecap="round"
      stroke-linejoin="round">
      <path d="m6 9 6 6 6-6" />
    </svg>
  `,
  host: { class: 'btn-icon' },
})
export class ChevronDownIcon {}
