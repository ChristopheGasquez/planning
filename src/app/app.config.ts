import {
  ApplicationConfig,
  inject,
  isDevMode,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import { provideRouter, TitleStrategy, withRouterConfig } from '@angular/router';
import { provideTransloco, TranslocoConfig } from '@jsverse/transloco';

import { routes } from './app.routes';
import { authInterceptor } from './core/interceptors/auth.interceptor';
import { AppConfigService } from './core/services/app-config.service';
import { LanguageService } from './core/services/language.service';
import { PageTitleStrategy } from './core/services/page-title.strategy';
import { ThemeService } from './core/services/theme.service';
import { TranslocoHttpLoader } from './core/services/transloco-loader.service';

export const i18nConfig: Partial<TranslocoConfig> = {
  availableLangs: ['fr', 'en'],
  // LanguageService sets the active language (choice or browser) at startup
  defaultLang: 'fr',
  fallbackLang: 'fr',
  // Texts already shown follow a change of language
  reRenderOnLangChange: true,
  prodMode: !isDevMode(),
};

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    // Child routes (edit, events) read the planning :id of their parent
    provideRouter(routes, withRouterConfig({ paramsInheritanceStrategy: 'always' })),
    { provide: TitleStrategy, useExisting: PageTitleStrategy },
    provideHttpClient(withFetch(), withInterceptors([authInterceptor])),
    provideTransloco({
      config: i18nConfig,
      loader: TranslocoHttpLoader,
    }),
    provideAppInitializer(() => {
      inject(LanguageService);
    }),
    provideAppInitializer(() => {
      inject(ThemeService);
    }),
    provideAppInitializer(() => inject(AppConfigService).load()),
  ],
};
