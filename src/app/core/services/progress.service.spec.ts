import {
  createEnvironmentInjector,
  EnvironmentInjector,
  runInInjectionContext,
  signal,
  Signal,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { ProgressService } from './progress.service';

describe('ProgressService', () => {
  // A destroyable caller, like a page
  function track(loading: Signal<boolean>) {
    const caller = createEnvironmentInjector([], TestBed.inject(EnvironmentInjector));
    runInInjectionContext(caller, () => TestBed.inject(ProgressService).track(loading));
    TestBed.tick();
    return caller;
  }

  const active = () => TestBed.inject(ProgressService).active();

  it('is idle by default', () => {
    expect(active()).toBe(false);
  });

  it('is active while a tracked load runs', () => {
    const loading = signal(true);
    track(loading);
    expect(active()).toBe(true);

    loading.set(false);
    TestBed.tick();
    expect(active()).toBe(false);

    loading.set(true);
    TestBed.tick();
    expect(active()).toBe(true);
  });

  it('stays active until every tracked load is over', () => {
    const first = signal(true);
    const second = signal(true);
    track(first);
    track(second);

    first.set(false);
    TestBed.tick();
    expect(active()).toBe(true);

    second.set(false);
    TestBed.tick();
    expect(active()).toBe(false);
  });

  it('forgets the load of a destroyed caller', () => {
    const leaving = track(signal(true));
    track(signal(false));

    leaving.destroy();
    TestBed.tick();
    expect(active()).toBe(false);
  });
});
