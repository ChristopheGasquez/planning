import { Component, inject } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';

import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-access-denied',
  imports: [TranslocoPipe],
  templateUrl: './access-denied.html',
  styleUrl: './access-denied.scss',
})
export class AccessDenied {
  protected readonly authService = inject(AuthService);
}
