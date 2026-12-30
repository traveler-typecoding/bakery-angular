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
        path: 'items',
        canActivate: [permissionGuard('items', 'read')],
        loadChildren: () =>
          import('./features/inventory/inventory.routes').then((m) => m.itemRoutes),
      },
      {
        path: 'item-categories',
        canActivate: [permissionGuard('item_categories', 'read')],
        loadChildren: () =>
          import('./features/inventory/inventory.routes').then((m) => m.categoryRoutes),
      },
      {
        path: 'units',
        canActivate: [permissionGuard('units', 'read')],
        loadChildren: () =>
          import('./features/inventory/inventory.routes').then((m) => m.unitRoutes),
      },
      {
        path: 'suppliers',
        canActivate: [permissionGuard('suppliers', 'read')],
        loadChildren: () =>
          import('./features/inventory/inventory.routes').then((m) => m.supplierRoutes),
      },
      {
        path: 'customers',
        canActivate: [permissionGuard('customers', 'read')],
        loadChildren: () => import('./features/sales/sales.routes').then((m) => m.customerRoutes),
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
