import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';

import { ToastService } from './toast.service';

describe('ToastService', () => {
  let service: ToastService;

  beforeEach(() => {
    vi.useFakeTimers();
    service = TestBed.inject(ToastService);
  });

  afterEach(() => vi.useRealTimers());

  it('shows a message', () => {
    service.show('api.planning.deleted');

    expect(service.toasts()).toEqual([{ id: 0, key: 'api.planning.deleted', params: undefined }]);
  });

  it('dismisses a message', () => {
    service.show('first');
    service.show('second');

    service.dismiss(0);

    expect(service.toasts().map((toast) => toast.key)).toEqual(['second']);
  });

  it('hides a message after 3 seconds', () => {
    service.show('api.planning.deleted');

    vi.advanceTimersByTime(2999);
    expect(service.toasts()).toHaveLength(1);
    vi.advanceTimersByTime(1);
    expect(service.toasts()).toEqual([]);
  });

  it('keeps an error for 5 seconds', () => {
    service.error(new HttpErrorResponse({ status: 500 }));

    vi.advanceTimersByTime(4999);
    expect(service.toasts()).toHaveLength(1);
    vi.advanceTimersByTime(1);
    expect(service.toasts()).toEqual([]);
  });

  it('shows an API error', () => {
    service.error(
      new HttpErrorResponse({
        status: 429,
        error: { code: 'throttle.too_many_requests', params: { retryAfter: 30 } },
      }),
    );

    expect(service.toasts()[0]).toMatchObject({
      key: 'api.throttle.too_many_requests',
      params: { retryAfter: 30 },
    });
  });
});
