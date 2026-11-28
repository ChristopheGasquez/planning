import { Component } from '@angular/core';

// Funnel of the filter button; the button carries the accessible name
@Component({
  selector: 'app-filter-icon',
  template: `
    <svg
      aria-hidden="true"
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.6"
      stroke-linecap="round"
      stroke-linejoin="round">
      <path d="M4 5h16l-6 7.5V19l-4-2v-4.5z" />
    </svg>
  `,
  host: { class: 'btn-icon' },
})
export class FilterIcon {}
