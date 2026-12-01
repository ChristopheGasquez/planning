import { TestBed } from '@angular/core/testing';
import { TranslocoTestingModule } from '@jsverse/transloco';

import { ConfirmService } from './confirm.service';

describe('ConfirmService', () => {
  let service: ConfirmService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [
        TranslocoTestingModule.forRoot({
          langs: {
            fr: {
              common: { cancel: 'Annuler' },
              confirm: {
                title: 'Supprimer {{ name }} ?',
                message: 'Irréversible.',
                action: 'Supprimer',
                other: 'Supprimer ce jour',
              },
            },
          },
          translocoConfig: { availableLangs: ['fr'], defaultLang: 'fr' },
        }),
      ],
    });
    service = TestBed.inject(ConfirmService);
  });

  function ask() {
    const answer = vi.fn();
    service
      .ask({
        title: 'confirm.title',
        message: 'confirm.message',
        confirm: 'confirm.action',
        params: { name: 'Planning Lucas' },
      })
      .subscribe(answer);
    TestBed.tick();
    const dialog = document.querySelector<HTMLElement>('app-confirm-dialog')!;
    const [cancel, confirm] = [...dialog.querySelectorAll<HTMLButtonElement>('button')];
    return { answer, dialog, cancel, confirm };
  }

  it('shows the translated title, message and actions', () => {
    const { dialog, cancel, confirm } = ask();

    expect(dialog.querySelector('h2')?.textContent).toContain('Supprimer Planning Lucas ?');
    expect(dialog.textContent).toContain('Irréversible.');
    expect(cancel.textContent).toContain('Annuler');
    expect(confirm.textContent).toContain('Supprimer');
  });

  it('answers true on confirm', () => {
    const { answer, confirm } = ask();

    confirm.click();

    expect(answer).toHaveBeenCalledWith(true);
  });

  it('answers false on cancel', () => {
    const { answer, cancel } = ask();

    cancel.click();

    expect(answer).toHaveBeenCalledWith(false);
  });

  it('answers false on Escape', () => {
    const { answer, dialog } = ask();

    dialog.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', keyCode: 27, bubbles: true }),
    );

    expect(answer).toHaveBeenCalledWith(false);
  });

  describe('with a second action', () => {
    function choose() {
      const answer = vi.fn();
      service
        .choose({
          title: 'confirm.title',
          message: 'confirm.message',
          other: 'confirm.other',
          confirm: 'confirm.action',
          params: { name: 'Judo' },
        })
        .subscribe(answer);
      TestBed.tick();
      const dialog = document.querySelector<HTMLElement>('app-confirm-dialog')!;
      const buttons = [...dialog.querySelectorAll<HTMLButtonElement>('button')];
      return { answer, buttons };
    }

    it('shows it between cancel and the main action', () => {
      const { buttons } = choose();

      expect(buttons.map((button) => button.textContent?.trim())).toEqual([
        'Annuler',
        'Supprimer ce jour',
        'Supprimer',
      ]);
    });

    it.each([
      { index: 0, choice: null },
      { index: 1, choice: 'other' },
      { index: 2, choice: 'confirm' },
    ])('answers $choice for the button $index', ({ index, choice }) => {
      const { answer, buttons } = choose();

      buttons[index].click();

      expect(answer).toHaveBeenCalledWith(choice);
    });
  });

  it('has no second action without one', () => {
    ask();

    expect(document.querySelectorAll('app-confirm-dialog button')).toHaveLength(2);
  });
});
