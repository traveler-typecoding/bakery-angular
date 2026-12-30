import { Routes } from '@angular/router';

import { permissionGuard } from '../../core/auth/auth.guards';

// Child routes of /customers. The parent route applies permissionGuard('customers', 'read').
export const customerRoutes: Routes = [
  {
    path: '',
    title: 'Customers · Bakery',
    loadComponent: () => import('./customer-list/customer-list').then((m) => m.CustomerList),
  },
  {
    // The same page as :id, in create mode: data.id binds "new" to its id input.
    path: 'new',
    title: 'New customer · Bakery',
    canActivate: [permissionGuard('customers', 'create')],
    data: { id: 'new' },
    loadComponent: () => import('./customer-detail/customer-detail').then((m) => m.CustomerDetail),
  },
  {
    path: ':id',
    title: 'Customer · Bakery',
    loadComponent: () => import('./customer-detail/customer-detail').then((m) => m.CustomerDetail),
  },
];
