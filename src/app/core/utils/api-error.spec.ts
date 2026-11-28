import { HttpErrorResponse } from '@angular/common/http';
import { FormArray, FormControl, FormGroup } from '@angular/forms';

import { applyValidationErrors, apiErrorMessage } from './api-error';

function httpError(status: number, error: unknown) {
  return new HttpErrorResponse({ status, error });
}

describe('apiErrorMessage', () => {
  it('translates the API code with its params', () => {
    const error = httpError(409, { code: 'planning.limit.plannings', params: { max: 50 } });

    expect(apiErrorMessage(error)).toEqual({
      key: 'api.planning.limit.plannings',
      params: { max: 50 },
    });
  });

  it('falls back on a network error', () => {
    expect(apiErrorMessage(httpError(0, null))).toEqual({ key: 'api.network' });
  });

  it('falls back on an error without code', () => {
    expect(apiErrorMessage(httpError(500, 'Internal Server Error'))).toEqual({
      key: 'api.unknown',
    });
  });

  it('falls back on a non HTTP error', () => {
    expect(apiErrorMessage(new Error('boom'))).toEqual({ key: 'api.unknown' });
  });
});

describe('applyValidationErrors', () => {
  function form() {
    return new FormGroup({
      name: new FormControl(''),
      categories: new FormArray([
        new FormGroup({ name: new FormControl('') }),
        new FormGroup({ name: new FormControl('') }),
      ]),
    });
  }

  function validationError(...keys: string[]) {
    return httpError(400, {
      code: 'validation.failed',
      params: { fields: keys.map((key) => ({ key, code: `validation.${key}.maxLength` })) },
    });
  }

  it('puts the error on nested controls', () => {
    const value = form();

    expect(applyValidationErrors(value, validationError('name', 'categories.1.name'))).toBe(true);
    expect(value.get('name')?.errors).toEqual({ server: 'validation.name.maxLength' });
    expect(value.get('categories.1.name')?.errors).toEqual({
      server: 'validation.categories.1.name.maxLength',
    });
    expect(value.get('categories.0.name')?.errors).toBeNull();
  });

  it('answers false when a field has no control', () => {
    const value = form();

    expect(applyValidationErrors(value, validationError('name', 'events.0.endMinute'))).toBe(false);
    expect(value.get('name')?.errors).not.toBeNull();
  });

  it('answers false for other errors', () => {
    const value = form();

    expect(applyValidationErrors(value, httpError(404, { code: 'planning.not_found' }))).toBe(
      false,
    );
    expect(applyValidationErrors(value, new Error('boom'))).toBe(false);
    expect(applyValidationErrors(value, validationError())).toBe(false);
  });
});
