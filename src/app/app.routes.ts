import { Routes } from '@angular/router';

import { accessGuard } from './core/guards/access.guard';
import { authGuard } from './core/guards/auth.guard';
import { guestGuard } from './core/guards/guest.guard';
import { planningResolver } from './core/resolvers/planning.resolver';
import { PrivateLayout } from './layouts/private-layout/private-layout';
import { PublicLayout } from './layouts/public-layout/public-layout';
import { RoutedDialog } from './shared/components/routed-dialog/routed-dialog';

const planningForm = () =>
  import('./features/plannings/planning-form/planning-form').then((m) => m.PlanningForm);
// Pane classes: below 600 px, forms take the whole screen and the detail rises from the bottom
const planningFormConfig = {
  ariaLabelledBy: 'planning-form-title',
  panelClass: 'dialog-pane--fullscreen',
};
const eventForm = () =>
  import('./features/plannings/event-form/event-form').then((m) => m.EventForm);
const eventFormConfig = {
  ariaLabelledBy: 'event-form-title',
  panelClass: 'dialog-pane--fullscreen',
};
const eventDetail = () =>
  import('./features/plannings/event-detail/event-detail').then((m) => m.EventDetail);
const eventDetailConfig = {
  ariaLabelledBy: 'event-detail-title',
  panelClass: 'dialog-pane--sheet',
};

export const routes: Routes = [
  {
    path: 'welcome',
    component: PublicLayout,
    canActivate: [guestGuard],
    children: [
      {
        path: '',
        loadComponent: () => import('./features/welcome/welcome').then((m) => m.Welcome),
      },
    ],
  },
  // Signed in without realm:planning: the header stays, for the profile and logout
  {
    path: 'access-denied',
    component: PrivateLayout,
    canActivate: [authGuard],
    children: [
      {
        path: '',
        title: 'accessDenied.title',
        loadComponent: () =>
          import('./features/access-denied/access-denied').then((m) => m.AccessDenied),
      },
    ],
  },
  {
    path: '',
    component: PrivateLayout,
    canActivate: [authGuard],
    // After authGuard: it reads the user that authGuard loads
    canActivateChild: [accessGuard],
    children: [
      {
        path: '',
        title: 'plannings.title',
        loadComponent: () =>
          import('./features/plannings/planning-list/planning-list').then((m) => m.PlanningList),
        children: [
          {
            path: 'new',
            title: 'planningForm.title.create',
            component: RoutedDialog,
            data: { dialog: planningForm, config: planningFormConfig, mode: 'create' },
          },
          {
            path: ':id/edit',
            title: 'planningForm.title.edit',
            component: RoutedDialog,
            resolve: { planning: planningResolver },
            data: { dialog: planningForm, config: planningFormConfig, mode: 'edit' },
          },
          {
            path: ':id/duplicate',
            title: 'planningForm.title.duplicate',
            component: RoutedDialog,
            resolve: { planning: planningResolver },
            data: { dialog: planningForm, config: planningFormConfig, mode: 'duplicate' },
          },
        ],
      },
      {
        path: 'plannings/:id',
        title: 'grid.pageTitle',
        loadComponent: () =>
          import('./features/plannings/planning-grid/planning-grid').then((m) => m.PlanningGrid),
        resolve: { planning: planningResolver },
        // Its own one-row header on mobile (wireframe MobileGrille); inherited by its dialogs
        data: { compactHeader: true },
        // Filters live in the matrix params: changing them does not reload the planning
        runGuardsAndResolvers: (from, to) => from.params['id'] !== to.params['id'],
        children: [
          {
            path: 'edit',
            title: 'planningForm.title.edit',
            component: RoutedDialog,
            resolve: { planning: planningResolver },
            data: { dialog: planningForm, config: planningFormConfig, mode: 'edit' },
          },
          {
            path: 'events/new',
            title: 'eventForm.title.create',
            component: RoutedDialog,
            resolve: { planning: planningResolver },
            data: { dialog: eventForm, config: eventFormConfig },
          },
          {
            path: 'events/:eventId',
            title: 'eventDetail.pageTitle',
            component: RoutedDialog,
            resolve: { planning: planningResolver },
            data: { dialog: eventDetail, config: eventDetailConfig },
          },
          {
            path: 'events/:eventId/edit',
            title: 'eventForm.title.edit',
            component: RoutedDialog,
            resolve: { planning: planningResolver },
            data: { dialog: eventForm, config: eventFormConfig },
          },
        ],
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
