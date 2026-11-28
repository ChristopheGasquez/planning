import { FormControl, FormGroup } from '@angular/forms';

import { controlError, requiredText, timeRange, withinRange } from './form';

describe('requiredText', () => {
  it('refuses an empty or blank text', () => {
    expect(requiredText(new FormControl(''))).toEqual({ required: true });
    expect(requiredText(new FormControl('   '))).toEqual({ required: true });
    expect(requiredText(new FormControl(null))).toEqual({ required: true });
  });

  it('accepts a text', () => {
    expect(requiredText(new FormControl(' École '))).toBeNull();
  });
});

describe('timeRange', () => {
  const range = (startTime: string, endTime: string) =>
    timeRange(
      new FormGroup({ startTime: new FormControl(startTime), endTime: new FormControl(endTime) }),
    );

  it('accepts an end after the start', () => {
    expect(range('08:00', '18:00')).toBeNull();
  });

  it('accepts midnight as an end', () => {
    expect(range('20:00', '00:00')).toBeNull();
  });

  it('refuses an end before or at the start', () => {
    expect(range('18:00', '08:00')).toEqual({ timeRange: true });
    expect(range('08:00', '08:00')).toEqual({ timeRange: true });
  });

  it('leaves an empty time to the required validator', () => {
    expect(range('', '08:00')).toBeNull();
  });
});

describe('controlError', () => {
  function touched(value: string, errors: Record<string, unknown> | null) {
    const control = new FormControl(value);
    control.setErrors(errors);
    control.markAsTouched();
    return control;
  }

  it('says nothing before the control is touched', () => {
    const control = new FormControl('');
    control.setErrors({ required: true });

    expect(controlError(control)).toBeNull();
  });

  it('describes the first error', () => {
    expect(controlError(touched('', { required: true }))).toEqual({ key: 'form.required' });
    expect(controlError(touched('x', { maxlength: { requiredLength: 100 } }))).toEqual({
      key: 'form.maxLength',
      params: { max: 100 },
    });
    expect(controlError(touched('x', { server: 'validation.name.maxLength' }))).toEqual({
      key: 'api.validation.field',
    });
  });

  it('says nothing for a valid or unknown error', () => {
    expect(controlError(touched('x', null))).toBeNull();
    expect(controlError(touched('x', { pattern: true }))).toBeNull();
  });
});

describe('withinRange', () => {
  const validate = (startTime: string, endTime: string, endMinute = 18 * 60) =>
    withinRange({ startMinute: 8 * 60, endMinute })(
      new FormGroup({ startTime: new FormControl(startTime), endTime: new FormControl(endTime) }),
    );

  it('accepts an event within the range', () => {
    expect(validate('08:00', '18:00')).toBeNull();
  });

  it.each([
    ['before its start', '07:45', '09:00'],
    ['after its end', '17:00', '18:15'],
  ])('refuses an event %s', (_, startTime, endTime) => {
    expect(validate(startTime, endTime)).toEqual({ outOfRange: true });
  });

  it('takes an end at 00:00 as midnight', () => {
    expect(validate('20:00', '00:00', 24 * 60)).toBeNull();
    expect(validate('20:00', '00:00')).toEqual({ outOfRange: true });
  });

  it('waits for both times', () => {
    expect(validate('', '09:00')).toBeNull();
  });
});
