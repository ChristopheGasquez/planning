import { Component } from '@angular/core';

// Dots of the action menu buttons; the button carries the accessible name
@Component({
  selector: 'app-more-icon',
  template: `
    <svg
      aria-hidden="true"
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="currentColor">
      <circle
        cx="5"
        cy="12"
        r="1.6" />
      <circle
        cx="12"
        cy="12"
        r="1.6" />
      <circle
        cx="19"
        cy="12"
        r="1.6" />
    </svg>
  `,
  host: { class: 'btn-icon' },
})
export class MoreIcon {}
