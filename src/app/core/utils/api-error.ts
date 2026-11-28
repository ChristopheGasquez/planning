import { HttpErrorResponse } from '@angular/common/http';
import { AbstractControl } from '@angular/forms';

import { ApiError } from '../models/api-error.model';

export interface Translatable {
  key: string;
  params?: Record<string, unknown>;
}

/** Translation of an HTTP error: `api.<code>`, or a network / unknown fallback. */
export function apiErrorMessage(error: unknown): Translatable {
  if (!(error instanceof HttpErrorResponse)) {
    return { key: 'api.unknown' };
  }
  const body = error.error as ApiError | null;
  if (body?.code) {
    return { key: `api.${body.code}`, params: body.params };
  }
  return { key: error.status === 0 ? 'api.network' : 'api.unknown' };
}

/**
 * Puts the `validation.failed` fields on the matching controls (keys are paths, `categories.2.name`).
 * False when the error is not a validation error or a field has no control: show it another way.
 */
export function applyValidationErrors(form: AbstractControl, error: unknown): boolean {
  const body = error instanceof HttpErrorResponse ? (error.error as ApiError | null) : null;
  const fields = body?.code === 'validation.failed' ? (body.params?.fields ?? []) : [];
  let applied = fields.length > 0;
  for (const { key, code } of fields) {
    const control = form.get(key);
    if (control) {
      control.setErrors({ server: code });
    } else {
      applied = false;
    }
  }
  return applied;
}
