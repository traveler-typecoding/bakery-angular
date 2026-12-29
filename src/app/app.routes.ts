import { Routes } from '@angular/router';

import { authGuard, guestGuard, permissionGuard, superAdminGuard } from './core/auth/auth.guards';

export const routes: Routes = [
  {
    path: 'login',
    title: 'Sign in · Bakery',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/login/login').then((m) => m.Login),
  },
  {
    // Every page for logged-in users sits inside the shell (top bar + navigation).
    path: '',
    canActivate: [authGuard],
    loadComponent: () => import('./core/layout/shell').then((m) => m.Shell),
    children: [
      {
        path: '',
        pathMatch: 'full',
        title: 'Home · Bakery',
        loadComponent: () => import('./features/home/home').then((m) => m.Home),
      },
      {
        path: 'outlets',
        canActivate: [permissionGuard('outlets', 'read')],
        loadChildren: () => import('./features/org/org.routes').then((m) => m.outletRoutes),
      },
      {
        path: 'positions',
        canActivate: [permissionGuard('positions', 'read')],
        loadChildren: () => import('./features/org/org.routes').then((m) => m.positionRoutes),
      },
      {
        path: 'admin',
        canActivate: [superAdminGuard],
        loadChildren: () => import('./features/admin/admin.routes').then((m) => m.adminRoutes),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
