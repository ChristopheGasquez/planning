import { TestBed } from '@angular/core/testing';

import { Swatch } from './swatch';

describe('Swatch', () => {
  function render(color?: 3) {
    const fixture = TestBed.createComponent(Swatch);
    if (color) {
      fixture.componentRef.setInput('color', color);
    }
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('shows the tint of its color', () => {
    const swatch = render(3);

    expect(swatch.classList).toContain('swatch');
    expect(swatch.classList).not.toContain('swatch--nd');
    expect(swatch.style.getPropertyValue('--pla-cat')).toBe('var(--pla-color-cat-3)');
  });

  it('is "Non définie" without a color', () => {
    const swatch = render();

    expect(swatch.classList).toContain('swatch--nd');
    expect(swatch.style.getPropertyValue('--pla-cat')).toBe('');
  });
});
