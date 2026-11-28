import { Component } from '@angular/core';

// Cross of the close buttons; the button carries the accessible name
@Component({
  selector: 'app-close-icon',
  template: `
    <svg
      aria-hidden="true"
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.6"
      stroke-linecap="round">
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  `,
  host: { class: 'close-icon' },
})
export class CloseIcon {}
