import { CdkMenu, CdkMenuItemRadio, CdkMenuTrigger } from '@angular/cdk/menu';
import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';

import { LanguageService } from '../../core/services/language.service';
import { ChevronDownIcon } from '../../shared/components/chevron-down-icon/chevron-down-icon';

@Component({
  selector: 'app-public-layout',
  imports: [
    RouterOutlet,
    TranslocoPipe,
    CdkMenuTrigger,
    CdkMenu,
    CdkMenuItemRadio,
    ChevronDownIcon,
  ],
  templateUrl: './public-layout.html',
  styleUrl: './public-layout.scss',
})
export class PublicLayout {
  protected readonly languageService = inject(LanguageService);
}
