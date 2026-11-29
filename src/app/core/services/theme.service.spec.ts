import { TestBed } from '@angular/core/testing';

import { ThemeService } from './theme.service';

describe('ThemeService', () => {
  const html = document.documentElement;

  afterEach(() => {
    localStorage.clear();
    html.removeAttribute('data-theme');
  });

  function create(): ThemeService {
    const service = TestBed.inject(ThemeService);
    TestBed.tick();
    return service;
  }

  it('follows the system when nothing is stored', () => {
    const service = create();

    expect(service.theme()).toBe('system');
    expect(html.hasAttribute('data-theme')).toBe(false);
  });

  it('applies the stored theme', () => {
    localStorage.setItem('theme', 'kids');
    const service = create();

    expect(service.theme()).toBe('kids');
    expect(html.getAttribute('data-theme')).toBe('kids');
  });

  it('falls back to the system on an unknown stored theme', () => {
    localStorage.setItem('theme', 'removed-theme');

    expect(create().theme()).toBe('system');
  });

  it.each(['elegant-dark', 'pop'] as const)('applies and stores a chosen theme: %s', (theme) => {
    const service = create();

    service.theme.set(theme);
    TestBed.tick();

    expect(html.getAttribute('data-theme')).toBe(theme);
    expect(localStorage.getItem('theme')).toBe(theme);
  });

  it('forgets the choice when going back to the system', () => {
    localStorage.setItem('theme', 'kids');
    const service = create();

    service.theme.set('system');
    TestBed.tick();

    expect(html.hasAttribute('data-theme')).toBe(false);
    expect(localStorage.getItem('theme')).toBeNull();
  });
});
