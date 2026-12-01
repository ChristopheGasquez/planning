import {
  ApplicationConfig,
  inject,
  isDevMode,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import { provideRouter, TitleStrategy, withRouterConfig } from '@angular/router';
import { getBrowserLang, provideTransloco } from '@jsverse/transloco';

import { routes } from './app.routes';
import { authInterceptor } from './core/interceptors/auth.interceptor';
import { AppConfigService } from './core/services/app-config.service';
import { PageTitleStrategy } from './core/services/page-title.strategy';
import { ThemeService } from './core/services/theme.service';
import { TranslocoHttpLoader } from './core/services/transloco-loader.service';

const availableLangs = ['fr', 'en'];
// No language selector yet: follow the browser, French otherwise
const browserLang = getBrowserLang();
const lang = browserLang && availableLangs.includes(browserLang) ? browserLang : 'fr';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    // Child routes (edit, events) read the planning :id of their parent
    provideRouter(routes, withRouterConfig({ paramsInheritanceStrategy: 'always' })),
    { provide: TitleStrategy, useExisting: PageTitleStrategy },
    provideHttpClient(withFetch(), withInterceptors([authInterceptor])),
    provideTransloco({
      config: {
        availableLangs,
        defaultLang: lang,
        fallbackLang: 'fr',
        prodMode: !isDevMode(),
      },
      loader: TranslocoHttpLoader,
    }),
    provideAppInitializer(() => {
      document.documentElement.lang = lang;
    }),
    provideAppInitializer(() => {
      inject(ThemeService);
    }),
    provideAppInitializer(() => inject(AppConfigService).load()),
  ],
};
