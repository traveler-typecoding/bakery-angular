import { Routes } from '@angular/router';

// Child routes of /admin. The parent route applies superAdminGuard.
export const adminRoutes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'roles' },
  {
    path: 'roles',
    title: 'Groups · Bakery',
    loadComponent: () => import('./role-list/role-list').then((m) => m.RoleList),
  },
  {
    path: 'roles/:id',
    title: 'Group · Bakery',
    loadComponent: () => import('./role-detail/role-detail').then((m) => m.RoleDetail),
  },
  {
    path: 'users',
    title: 'Users · Bakery',
    loadComponent: () => import('./user-list/user-list').then((m) => m.UserList),
  },
  {
    // Before users/:id, so "new" isn't read as an id.
    path: 'users/new',
    title: 'New user · Bakery',
    loadComponent: () => import('./user-new/user-new').then((m) => m.UserNew),
  },
  {
    path: 'users/:id',
    title: 'User access · Bakery',
    loadComponent: () => import('./user-detail/user-detail').then((m) => m.UserDetail),
  },
];
