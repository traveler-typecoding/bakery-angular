import { HttpClient } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, finalize, firstValueFrom, map, Observable, of, shareReplay, tap } from 'rxjs';

import { API_BASE } from '../api';
import { SUPER_ADMIN_ROLE, TokenResponse, User } from './auth.models';

interface Session {
  accessToken: string;
  user: User;
}

/**
 * Holds the logged-in user and the access token.
 *
 * The access token lives only in memory (not localStorage), so a script
 * injected into the page can't read it from storage. After a page reload it is
 * gone, and restoreSession() gets a new one with the HttpOnly refresh cookie,
 * which the browser sends by itself.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);

  private readonly session = signal<Session | null>(null);
  private refreshInFlight: Observable<string | null> | null = null;

  readonly user = computed(() => this.session()?.user ?? null);
  readonly isLoggedIn = computed(() => this.session() !== null);
  readonly isSuperAdmin = computed(() => this.user()?.roles.includes(SUPER_ADMIN_ROLE) ?? false);

  accessToken(): string | null {
    return this.session()?.accessToken ?? null;
  }

  /**
   * Whether the user may do action on resource, e.g. can('outlets', 'create').
   * Only for showing or hiding things: the backend checks every request itself.
   */
  can(resource: string, action: string): boolean {
    return (
      this.isSuperAdmin() || (this.user()?.permissions.includes(`${resource}.${action}`) ?? false)
    );
  }

  login(username: string, password: string): Observable<User> {
    return this.http
      .post<TokenResponse>(`${API_BASE}/auth/login`, { username, password })
      .pipe(
        tap((res) => this.setSession(res)),
        map((res) => res.user),
      );
  }

  /**
   * Gets a new access token using the refresh cookie. Emits the token, or null
   * if the session is gone (then the user is logged out locally). Calls made
   * while a refresh is running share that one request.
   */
  refresh(): Observable<string | null> {
    this.refreshInFlight ??= this.http.post<TokenResponse>(`${API_BASE}/auth/refresh`, null).pipe(
      tap((res) => this.setSession(res)),
      map((res) => res.access_token),
      catchError(() => {
        this.session.set(null);
        return of(null);
      }),
      finalize(() => (this.refreshInFlight = null)),
      shareReplay(1),
    );
    return this.refreshInFlight;
  }

  /** Revokes the session on the server and forgets it here, even if the server call fails. */
  logout(): Observable<void> {
    return this.http.post<void>(`${API_BASE}/auth/logout`, null).pipe(
      catchError(() => of(undefined)),
      map(() => this.session.set(null)),
    );
  }

  /** Runs once at app start: logs the user back in if the refresh cookie is still valid. */
  restoreSession(): Promise<void> {
    return firstValueFrom(this.refresh()).then(() => undefined);
  }

  /** Called when the session can't be refreshed while the user is in the app. */
  sessionExpired(): void {
    this.session.set(null);
    void this.router.navigateByUrl('/login');
  }

  private setSession(res: TokenResponse): void {
    this.session.set({ accessToken: res.access_token, user: res.user });
  }
}
