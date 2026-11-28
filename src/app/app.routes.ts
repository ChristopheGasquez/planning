import { Routes } from '@angular/router';

import { authGuard } from './core/guards/auth.guard';
import { guestGuard } from './core/guards/guest.guard';
import { planningResolver } from './core/resolvers/planning.resolver';
import { PrivateLayout } from './layouts/private-layout/private-layout';
import { PublicLayout } from './layouts/public-layout/public-layout';
import { RoutedDialog } from './shared/components/routed-dialog/routed-dialog';

const planningForm = () =>
  import('./features/plannings/planning-form/planning-form').then((m) => m.PlanningForm);
const planningFormConfig = { ariaLabelledBy: 'planning-form-title' };
const eventForm = () =>
  import('./features/plannings/event-form/event-form').then((m) => m.EventForm);
const eventFormConfig = { ariaLabelledBy: 'event-form-title' };
const eventDetail = () =>
  import('./features/plannings/event-detail/event-detail').then((m) => m.EventDetail);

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
  {
    path: '',
    component: PrivateLayout,
    canActivate: [authGuard],
    children: [
      {
        path: '',
        loadComponent: () =>
          import('./features/plannings/planning-list/planning-list').then((m) => m.PlanningList),
        children: [
          {
            path: 'new',
            component: RoutedDialog,
            data: { dialog: planningForm, config: planningFormConfig, mode: 'create' },
          },
          {
            path: ':id/edit',
            component: RoutedDialog,
            resolve: { planning: planningResolver },
            data: { dialog: planningForm, config: planningFormConfig, mode: 'edit' },
          },
          {
            path: ':id/duplicate',
            component: RoutedDialog,
            resolve: { planning: planningResolver },
            data: { dialog: planningForm, config: planningFormConfig, mode: 'duplicate' },
          },
        ],
      },
      {
        path: 'plannings/:id',
        loadComponent: () =>
          import('./features/plannings/planning-grid/planning-grid').then((m) => m.PlanningGrid),
        resolve: { planning: planningResolver },
        // Filters live in the matrix params: changing them does not reload the planning
        runGuardsAndResolvers: (from, to) => from.params['id'] !== to.params['id'],
        children: [
          {
            path: 'edit',
            component: RoutedDialog,
            resolve: { planning: planningResolver },
            data: { dialog: planningForm, config: planningFormConfig, mode: 'edit' },
          },
          {
            path: 'events/new',
            component: RoutedDialog,
            resolve: { planning: planningResolver },
            data: { dialog: eventForm, config: eventFormConfig },
          },
          {
            path: 'events/:eventId',
            component: RoutedDialog,
            resolve: { planning: planningResolver },
            data: { dialog: eventDetail, config: { ariaLabelledBy: 'event-detail-title' } },
          },
          {
            path: 'events/:eventId/edit',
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
