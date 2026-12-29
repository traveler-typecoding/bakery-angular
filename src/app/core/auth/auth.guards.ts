import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

import { AuthService } from './auth.service';

/** Pages for logged-in users. Others go to /login. */
export const authGuard: CanActivateFn = () =>
  inject(AuthService).isLoggedIn() || inject(Router).createUrlTree(['/login']);

/** The login page. Users who are already logged in go to the home page. */
export const guestGuard: CanActivateFn = () =>
  !inject(AuthService).isLoggedIn() || inject(Router).createUrlTree(['/']);

/**
 * Pages that need a permission, e.g. permissionGuard('outlets', 'read').
 * Users without it go to the home page. Super admins always pass.
 */
export const permissionGuard =
  (resource: string, action: string): CanActivateFn =>
  () =>
    inject(AuthService).can(resource, action) || inject(Router).createUrlTree(['/']);

/** Access management pages. Users who aren't super admins go to the home page. */
export const superAdminGuard: CanActivateFn = () =>
  inject(AuthService).isSuperAdmin() || inject(Router).createUrlTree(['/']);
