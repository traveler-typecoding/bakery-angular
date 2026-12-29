import { Routes } from '@angular/router';

// Child routes of /outlets and /positions. The parent routes apply
// permissionGuard (outlets.read / positions.read).
export const outletRoutes: Routes = [
  {
    path: '',
    title: 'Outlets · Bakery',
    loadComponent: () => import('./outlet-list/outlet-list').then((m) => m.OutletList),
  },
  {
    path: ':id',
    title: 'Outlet · Bakery',
    loadComponent: () => import('./outlet-detail/outlet-detail').then((m) => m.OutletDetail),
  },
];

export const positionRoutes: Routes = [
  {
    path: '',
    title: 'Positions · Bakery',
    loadComponent: () => import('./position-list/position-list').then((m) => m.PositionList),
  },
  {
    path: ':id',
    title: 'Position · Bakery',
    loadComponent: () => import('./position-detail/position-detail').then((m) => m.PositionDetail),
  },
];
