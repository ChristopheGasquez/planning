import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

import { TimeRange } from '../models/planning.model';
import { fromTimeInput } from '../planning/time';
import { Translatable } from './api-error';

/** Required text: spaces alone do not count (the API trims). */
export const requiredText: ValidatorFn = (control) =>
  String(control.value ?? '').trim() ? null : { required: true };

/** Group validator: `endTime` must be after `startTime` ("00:00" as an end is midnight). */
export const timeRange: ValidatorFn = (group): ValidationErrors | null => {
  const { startTime, endTime } = group.value as { startTime: string; endTime: string };
  if (!startTime || !endTime) {
    return null;
  }
  return fromTimeInput(endTime, true) > fromTimeInput(startTime) ? null : { timeRange: true };
};

/** Group validator: the event stays within the planning range (spec 5.3). */
export function withinRange(range: TimeRange): ValidatorFn {
  return (group) => {
    const { startTime, endTime } = group.value as { startTime: string; endTime: string };
    if (!startTime || !endTime) {
      return null;
    }
    return fromTimeInput(startTime) >= range.startMinute &&
      fromTimeInput(endTime, true) <= range.endMinute
      ? null
      : { outOfRange: true };
  };
}

/** Message of the first error of a touched control. */
export function controlError(control: AbstractControl): Translatable | null {
  const errors = control.touched ? control.errors : null;
  if (errors?.['required']) {
    return { key: 'form.required' };
  }
  if (errors?.['maxlength']) {
    return { key: 'form.maxLength', params: { max: errors['maxlength'].requiredLength } };
  }
  if (errors?.['server']) {
    return { key: 'api.validation.field' };
  }
  return null;
}
