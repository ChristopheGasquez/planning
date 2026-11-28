import { Component } from '@angular/core';

// Arrow of the back links; the link text carries the meaning
@Component({
  selector: 'app-back-icon',
  template: `
    <svg
      aria-hidden="true"
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.8"
      stroke-linecap="round"
      stroke-linejoin="round">
      <path d="M19 12H5M11 6l-6 6 6 6" />
    </svg>
  `,
  host: { class: 'btn-icon' },
})
export class BackIcon {}
