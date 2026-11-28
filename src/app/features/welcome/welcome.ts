import { Component, inject } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';

import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-welcome',
  imports: [TranslocoPipe],
  templateUrl: './welcome.html',
})
export class Welcome {
  protected readonly authService = inject(AuthService);
}
