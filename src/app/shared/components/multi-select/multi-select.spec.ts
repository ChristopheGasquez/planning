import { BreakpointObserver } from '@angular/cdk/layout';
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { of } from 'rxjs';

import { MOBILE } from '../../../core/utils/breakpoints';
import { MultiSelect, MultiSelectOption } from './multi-select';

// A planning from Saturday to Tuesday: past Sunday, the display order is not the ISO order
const days: MultiSelectOption<number>[] = [
  { value: 6, label: 'Samedi', inText: 'samedi' },
  { value: 7, label: 'Dimanche', inText: 'dimanche' },
  { value: 1, label: 'Lundi', inText: 'lundi' },
  { value: 2, label: 'Mardi', inText: 'mardi' },
];

@Component({
  imports: [MultiSelect, ReactiveFormsModule],
  template: `
    <span id="days-label">Jours</span>
    <app-multi-select
      labelId="days-label"
      title="Jours de l'événement"
      placeholder="Choisir les jours"
      [formControl]="control"
      [options]="options()" />
  `,
})
class Host {
  readonly control = new FormControl<number[]>([], { nonNullable: true });
  readonly options = signal(days);
}

describe('MultiSelect', () => {
  async function render(value: number[] = [], mobile = false) {
    await TestBed.configureTestingModule({
      imports: [
        Host,
        TranslocoTestingModule.forRoot({
          langs: { fr: { common: { close: 'Fermer' } } },
          translocoConfig: { availableLangs: ['fr'], defaultLang: 'fr' },
        }),
      ],
      providers: [
        {
          provide: BreakpointObserver,
          useValue: { observe: () => of({ matches: mobile, breakpoints: { [MOBILE]: mobile } }) },
        },
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(Host);
    const host = fixture.componentInstance;
    host.control.setValue(value);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    const field = element.querySelector<HTMLButtonElement>('.multi-select')!;
    const summary = () => field.querySelector('.multi-select__value')!.textContent?.trim();
    // The list is rendered in the CDK overlay, outside the component
    const panel = () =>
      document.querySelector<HTMLElement>('.cdk-overlay-container [role="group"]');
    const boxes = () => [...panel()!.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')];
    async function open() {
      field.click();
      await fixture.whenStable();
    }
    async function check(label: string) {
      boxes()
        .find((box) => box.parentElement?.textContent?.trim() === label)!
        .click();
      await fixture.whenStable();
    }
    return { fixture, host, field, summary, panel, boxes, open, check };
  }

  it('names the chosen options in the display order, lowercase after the first', async () => {
    // The API sorts the days in ISO order
    const { summary } = await render([1, 6]);

    // The first letter is capitalized in CSS
    expect(summary()).toBe('samedi, lundi');
  });

  it('shows the placeholder while nothing is chosen', async () => {
    const { summary, field } = await render();

    expect(summary()).toBe('Choisir les jours');
    expect(field.querySelector('.multi-select__value--empty')).toBeTruthy();
  });

  it('is named by its label and its value', async () => {
    const { field, summary } = await render([6]);

    const [label, value] = field.getAttribute('aria-labelledby')!.split(' ');
    expect(document.getElementById(label)?.textContent).toBe('Jours');
    expect(document.getElementById(value)?.textContent?.trim()).toBe(summary());
  });

  it('lists every option, the chosen ones checked', async () => {
    const { open, panel, boxes, field } = await render([7, 2]);

    await open();

    expect(field.getAttribute('aria-expanded')).toBe('true');
    expect(panel()?.textContent).toContain("Jours de l'événement");
    expect(boxes().map((box) => [box.parentElement?.textContent?.trim(), box.checked])).toEqual([
      ['Samedi', false],
      ['Dimanche', true],
      ['Lundi', false],
      ['Mardi', true],
    ]);
  });

  it('sets the control in the display order, and empties it', async () => {
    const { open, check, host, summary } = await render();
    await open();

    await check('Lundi');
    await check('Samedi');
    expect(host.control.value).toEqual([6, 1]);
    expect(summary()).toBe('samedi, lundi');

    await check('Lundi');
    await check('Samedi');
    expect(host.control.value).toEqual([]);
    expect(summary()).toBe('Choisir les jours');
  });

  it('closes from its close button and gives the focus back to the field', async () => {
    const { open, panel, field, fixture, host } = await render();
    await open();

    panel()!.querySelector<HTMLButtonElement>('button[aria-label="Fermer"]')!.click();
    await fixture.whenStable();

    expect(panel()).toBeNull();
    expect(document.activeElement).toBe(field);
    expect(host.control.touched).toBe(true);
  });

  it('closes on Escape and gives the focus back to the field', async () => {
    const { open, panel, field, fixture } = await render();
    await open();

    panel()!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await fixture.whenStable();

    expect(panel()).toBeNull();
    expect(document.activeElement).toBe(field);
  });

  it('closes on a click elsewhere, and on the field without opening again', async () => {
    const { open, panel, field, fixture, host } = await render();
    await open();

    document.body.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await fixture.whenStable();
    expect(panel()).toBeNull();
    expect(host.control.touched).toBe(true);

    await open();
    field.click();
    await fixture.whenStable();
    expect(panel()).toBeNull();
    expect(field.getAttribute('aria-expanded')).toBe('false');
  });

  it('follows the disabled state of the control', async () => {
    const { host, field, fixture } = await render();

    host.control.disable();
    await fixture.whenStable();

    expect(field.disabled).toBe(true);
  });

  it('opens a panel from the bottom of the screen on mobile', async () => {
    const { open, check, host, fixture, field } = await render([], true);
    await open();

    expect(document.querySelector('.dialog-pane--sheet [role="group"]')).toBeTruthy();
    await check('Mardi');
    expect(host.control.value).toEqual([2]);

    document
      .querySelector<HTMLButtonElement>('.dialog-pane--sheet button[aria-label="Fermer"]')!
      .click();
    await fixture.whenStable();
    expect(document.querySelector('.dialog-pane--sheet')).toBeNull();
    expect(host.control.touched).toBe(true);
    expect(field.getAttribute('aria-expanded')).toBe('false');
  });
});
