import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { provideRouter, RouterOutlet, TitleStrategy, withRouterConfig } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { TranslocoTestingModule } from '@jsverse/transloco';

import { PageTitleStrategy } from './page-title.strategy';

@Component({ template: '<router-outlet />', imports: [RouterOutlet] })
class Page {}

const planning = {
  id: 'p1',
  name: 'Planning de Lucas',
  events: [{ id: 'e1', title: 'Judo' }],
};

describe('PageTitleStrategy', () => {
  async function navigate(url: string) {
    TestBed.configureTestingModule({
      imports: [
        TranslocoTestingModule.forRoot({
          langs: {
            fr: {
              header: { title: 'Plannings' },
              plannings: { title: 'Mes plannings' },
              grid: { pageTitle: '{{ name }}' },
              eventDetail: { pageTitle: '{{ title }}' },
            },
          },
          translocoConfig: { availableLangs: ['fr'], defaultLang: 'fr' },
        }),
      ],
      providers: [
        provideRouter(
          [
            { path: 'welcome', component: Page },
            { path: '', title: 'plannings.title', component: Page },
            {
              path: 'plannings/:id',
              title: 'grid.pageTitle',
              component: Page,
              data: { planning },
              children: [
                { path: 'events/:eventId', title: 'eventDetail.pageTitle', component: Page },
              ],
            },
          ],
          withRouterConfig({ paramsInheritanceStrategy: 'always' }),
        ),
        { provide: TitleStrategy, useExisting: PageTitleStrategy },
      ],
    });
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url);
    TestBed.tick();
    return TestBed.inject(Title);
  }

  it('shows only the app name without a route title', async () => {
    expect((await navigate('/welcome')).getTitle()).toBe('Plannings');
  });

  it('puts the page before the app name', async () => {
    expect((await navigate('/')).getTitle()).toBe('Mes plannings · Plannings');
  });

  it('names the planning and the event, deepest first', async () => {
    expect((await navigate('/plannings/p1/events/e1')).getTitle()).toBe(
      'Judo · Planning de Lucas · Plannings',
    );
  });

  it('follows the name set by the grid after a rename', async () => {
    const title = await navigate('/plannings/p1');
    TestBed.inject(PageTitleStrategy).planningName.set('Planning de Léa');
    TestBed.tick();
    expect(title.getTitle()).toBe('Planning de Léa · Plannings');
  });
});
