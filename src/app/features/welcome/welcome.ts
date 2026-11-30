import { Component, inject } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';

import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-welcome',
  imports: [TranslocoPipe],
  templateUrl: './welcome.html',
  styleUrl: './welcome.scss',
})
export class Welcome {
  protected readonly authService = inject(AuthService);
  /** Decorative week, Monday to Friday: blocks as top and height in %, and a category tint. */
  protected readonly preview = [
    {
      day: 1,
      blocks: [
        { top: 8, height: 42, tint: 3 },
        { top: 62, height: 16, tint: 1 },
      ],
    },
    {
      day: 2,
      blocks: [
        { top: 8, height: 42, tint: 3 },
        { top: 58, height: 22, tint: 2 },
      ],
    },
    {
      day: 3,
      blocks: [
        { top: 8, height: 22, tint: 3 },
        { top: 42, height: 30, tint: 4 },
      ],
    },
    {
      day: 4,
      blocks: [
        { top: 8, height: 42, tint: 3 },
        { top: 62, height: 16, tint: 1 },
      ],
    },
    {
      day: 5,
      blocks: [
        { top: 8, height: 32, tint: 3 },
        { top: 48, height: 14, tint: 5 },
        { top: 72, height: 16, tint: 2 },
      ],
    },
  ];
  protected readonly features = ['week', 'categories', 'print', 'devices'];
}
