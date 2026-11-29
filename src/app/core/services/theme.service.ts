import { effect, Injectable, signal } from '@angular/core';

export const THEMES = ['system', 'elegant-light', 'elegant-dark', 'kids', 'pop'] as const;
export type Theme = (typeof THEMES)[number];

@Injectable({ providedIn: 'root' })
export class ThemeService {
  readonly #storageKey = 'theme';

  readonly themes = THEMES;
  readonly theme = signal<Theme>(this.#storedTheme());

  constructor() {
    effect(() => {
      const theme = this.theme();
      // 'system' leaves the choice to prefers-color-scheme (styles/themes/_theme.scss)
      if (theme === 'system') {
        document.documentElement.removeAttribute('data-theme');
        localStorage.removeItem(this.#storageKey);
      } else {
        document.documentElement.setAttribute('data-theme', theme);
        localStorage.setItem(this.#storageKey, theme);
      }
    });
  }

  #storedTheme(): Theme {
    const stored = localStorage.getItem(this.#storageKey) as Theme | null;
    return stored && THEMES.includes(stored) ? stored : 'system';
  }
}
