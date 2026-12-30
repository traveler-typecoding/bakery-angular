import { Routes } from '@angular/router';

import { permissionGuard } from '../../core/auth/auth.guards';

// Child routes of /suppliers, /units, /item-categories and /items. The parent
// routes apply permissionGuard(<resource>, 'read').
export const supplierRoutes: Routes = [
  {
    path: '',
    title: 'Suppliers · Bakery',
    loadComponent: () => import('./supplier-list/supplier-list').then((m) => m.SupplierList),
  },
  {
    path: ':id',
    title: 'Supplier · Bakery',
    loadComponent: () => import('./supplier-detail/supplier-detail').then((m) => m.SupplierDetail),
  },
];

export const unitRoutes: Routes = [
  {
    path: '',
    title: 'Units · Bakery',
    loadComponent: () => import('./unit-list/unit-list').then((m) => m.UnitList),
  },
  {
    path: ':id',
    title: 'Unit · Bakery',
    loadComponent: () => import('./unit-detail/unit-detail').then((m) => m.UnitDetail),
  },
];

export const categoryRoutes: Routes = [
  {
    path: '',
    title: 'Item categories · Bakery',
    loadComponent: () => import('./category-list/category-list').then((m) => m.CategoryList),
  },
  {
    path: ':id',
    title: 'Item category · Bakery',
    loadComponent: () => import('./category-detail/category-detail').then((m) => m.CategoryDetail),
  },
];

export const itemRoutes: Routes = [
  {
    path: '',
    title: 'Items · Bakery',
    loadComponent: () => import('./item-list/item-list').then((m) => m.ItemList),
  },
  {
    // The same page as :id, in create mode: data.id binds "new" to its id input.
    path: 'new',
    title: 'New item · Bakery',
    canActivate: [permissionGuard('items', 'create')],
    data: { id: 'new' },
    loadComponent: () => import('./item-detail/item-detail').then((m) => m.ItemDetailPage),
  },
  {
    path: ':id',
    title: 'Item · Bakery',
    loadComponent: () => import('./item-detail/item-detail').then((m) => m.ItemDetailPage),
  },
];
