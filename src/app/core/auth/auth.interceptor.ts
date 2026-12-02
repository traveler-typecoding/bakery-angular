import { HttpErrorResponse, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, switchMap, throwError } from 'rxjs';

import { API_BASE } from '../api';
import { AuthService } from './auth.service';

// These endpoints work with the refresh cookie (or no auth at all), not the access token.
const COOKIE_ENDPOINTS = ['/auth/login', '/auth/refresh', '/auth/logout'].map((p) => API_BASE + p);

/**
 * Adds "Authorization: Bearer <access token>" to API calls. If the backend
 * answers 401 (token expired), refreshes once and retries the request; if the
 * refresh fails too, sends the user to the login page.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith(API_BASE) || COOKIE_ENDPOINTS.includes(req.url)) {
    return next(req);
  }

  const auth = inject(AuthService);
  return next(withToken(req, auth.accessToken())).pipe(
    catchError((err: unknown) => {
      if (!(err instanceof HttpErrorResponse) || err.status !== 401) {
        return throwError(() => err);
      }
      return auth.refresh().pipe(
        switchMap((token) => {
          if (!token) {
            auth.sessionExpired();
            return throwError(() => err);
          }
          return next(withToken(req, token));
        }),
      );
    }),
  );
};

function withToken(req: HttpRequest<unknown>, token: string | null): HttpRequest<unknown> {
  return token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;
}
