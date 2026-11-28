import { Injectable, signal } from '@angular/core';

import { apiErrorMessage, Translatable } from '../utils/api-error';

// A confirmation is read at a glance, an error needs time to be understood
const DURATION = 3000;
const ERROR_DURATION = 5000;

export interface Toast extends Translatable {
  id: number;
}

@Injectable({ providedIn: 'root' })
export class ToastService {
  readonly #toasts = signal<Toast[]>([]);
  readonly toasts = this.#toasts.asReadonly();
  #nextId = 0;

  show(key: string, params?: Record<string, unknown>, duration = DURATION): void {
    const toast = { id: this.#nextId++, key, params };
    this.#toasts.update((toasts) => [...toasts, toast]);
    setTimeout(() => this.dismiss(toast.id), duration);
  }

  error(error: unknown): void {
    const { key, params } = apiErrorMessage(error);
    this.show(key, params, ERROR_DURATION);
  }

  dismiss(id: number): void {
    this.#toasts.update((toasts) => toasts.filter((toast) => toast.id !== id));
  }
}
