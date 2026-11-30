import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TranslocoTestingModule } from '@jsverse/transloco';

import { PublicLayout } from './public-layout';

describe('PublicLayout', () => {
  async function render() {
    await TestBed.configureTestingModule({
      imports: [
        PublicLayout,
        TranslocoTestingModule.forRoot({
          langs: { fr: { header: { title: 'Plannings' } } },
          translocoConfig: { availableLangs: ['fr'], defaultLang: 'fr' },
        }),
      ],
      providers: [provideRouter([])],
    }).compileComponents();
    const fixture = TestBed.createComponent(PublicLayout);
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  it('renders the page inside main', async () => {
    expect((await render()).querySelector('main router-outlet')).toBeTruthy();
  });

  it('shows the brand in the header', async () => {
    expect((await render()).querySelector('header')?.textContent).toContain('Plannings');
  });
});
