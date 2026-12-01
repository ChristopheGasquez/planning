import { computed, effect, inject, Injectable, signal } from '@angular/core';
import { getBrowserLang, TranslocoService } from '@jsverse/transloco';

export const LANGUAGES = ['system', 'fr', 'en'] as const;
export type Language = (typeof LANGUAGES)[number];
export type Lang = Exclude<Language, 'system'>;

@Injectable({ providedIn: 'root' })
export class LanguageService {
  readonly #storageKey = 'language';
  readonly #transloco = inject(TranslocoService);

  readonly languages = LANGUAGES;
  readonly language = signal<Language>(this.#storedLanguage());
  /** Language of the texts: the chosen one, or the browser's for 'system' (French otherwise). */
  readonly lang = computed<Lang>(() => {
    const language = this.language();
    return language === 'system' ? browserLang() : language;
  });

  constructor() {
    // At once, not in the effect: the first texts loaded are in the right language
    this.#apply(this.lang());
    effect(() => {
      this.#apply(this.lang());
      if (this.language() === 'system') {
        localStorage.removeItem(this.#storageKey);
      } else {
        localStorage.setItem(this.#storageKey, this.language());
      }
    });
  }

  #apply(lang: Lang): void {
    this.#transloco.setActiveLang(lang);
    document.documentElement.lang = lang;
  }

  #storedLanguage(): Language {
    const stored = localStorage.getItem(this.#storageKey) as Language | null;
    return stored && LANGUAGES.includes(stored) ? stored : 'system';
  }
}

function browserLang(): Lang {
  return getBrowserLang() === 'en' ? 'en' : 'fr';
}
