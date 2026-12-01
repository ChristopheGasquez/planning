import { Component } from '@angular/core';

// Arrow of a menu item whose submenu opens on its left (account menu, on the right edge)
@Component({
  selector: 'app-chevron-left-icon',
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
      <path d="m15 6-6 6 6 6" />
    </svg>
  `,
  host: { class: 'btn-icon' },
})
export class ChevronLeftIcon {}
