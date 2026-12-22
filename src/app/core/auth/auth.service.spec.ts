import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';

import { TokenResponse } from './auth.models';
import { authInterceptor } from './auth.interceptor';
import { AuthService } from './auth.service';

function tokenResponse(token: string): TokenResponse {
  return {
    access_token: token,
    token_type: 'Bearer',
    expires_in: 900,
    user: {
      id: 1,
      username: 'owner',
      full_name: 'Hans Kristian',
      roles: ['staff'],
      permissions: ['outlets.read'],
    },
  };
}

const unauthorized = { status: 401, statusText: 'Unauthorized' };

describe('AuthService + authInterceptor', () => {
  let auth: AuthService;
  let http: HttpTestingController;
  let client: HttpClient;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    auth = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
    client = TestBed.inject(HttpClient);
  });

  afterEach(() => http.verify());

  function logIn(token = 't1'): void {
    auth.login('owner', 'secret123').subscribe();
    http.expectOne('/api/v1/auth/login').flush(tokenResponse(token));
  }

  it('login stores the user and sends the token on later API calls', () => {
    auth.login('owner', 'secret123').subscribe();
    const login = http.expectOne('/api/v1/auth/login');
    expect(login.request.body).toEqual({ username: 'owner', password: 'secret123' });
    expect(login.request.headers.has('Authorization')).toBe(false);
    login.flush(tokenResponse('t1'));

    expect(auth.isLoggedIn()).toBe(true);
    expect(auth.user()?.full_name).toBe('Hans Kristian');

    client.get('/api/v1/auth/me').subscribe();
    const me = http.expectOne('/api/v1/auth/me');
    expect(me.request.headers.get('Authorization')).toBe('Bearer t1');
    me.flush({});
  });

  it('refreshes once on 401 and retries with the new token', () => {
    logIn('t1');
    let body: unknown;
    client.get('/api/v1/auth/me').subscribe((b) => (body = b));

    http.expectOne('/api/v1/auth/me').flush({ error: 'expired' }, unauthorized);
    const refresh = http.expectOne('/api/v1/auth/refresh');
    expect(refresh.request.headers.has('Authorization')).toBe(false);
    refresh.flush(tokenResponse('t2'));

    const retry = http.expectOne('/api/v1/auth/me');
    expect(retry.request.headers.get('Authorization')).toBe('Bearer t2');
    retry.flush({ ok: true });
    expect(body).toEqual({ ok: true });
  });

  it('logs out locally and goes to /login when the refresh fails', () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    logIn('t1');
    let failed = false;
    client.get('/api/v1/auth/me').subscribe({ error: () => (failed = true) });

    http.expectOne('/api/v1/auth/me').flush({}, unauthorized);
    http.expectOne('/api/v1/auth/refresh').flush({ error: 'revoked' }, unauthorized);

    expect(failed).toBe(true);
    expect(auth.isLoggedIn()).toBe(false);
    expect(navigate).toHaveBeenCalledWith('/login');
  });

  it('restoreSession logs in when the refresh cookie is valid', async () => {
    const restored = auth.restoreSession();
    http.expectOne('/api/v1/auth/refresh').flush(tokenResponse('t3'));
    await restored;

    expect(auth.accessToken()).toBe('t3');
    expect(auth.user()?.username).toBe('owner');
  });

  it('restoreSession stays logged out without a valid cookie', async () => {
    const restored = auth.restoreSession();
    http.expectOne('/api/v1/auth/refresh').flush({ error: 'expired' }, unauthorized);
    await restored;

    expect(auth.isLoggedIn()).toBe(false);
  });

  it('can() follows the permissions, and a super admin may do everything', () => {
    expect(auth.can('outlets', 'read')).toBe(false); // not logged in
    logIn();
    expect(auth.isSuperAdmin()).toBe(false);
    expect(auth.can('outlets', 'read')).toBe(true);
    expect(auth.can('outlets', 'create')).toBe(false);

    auth.login('root', 'secret123').subscribe();
    const root = tokenResponse('t9');
    root.user = { ...root.user, roles: ['super_admin'], permissions: [] };
    http.expectOne('/api/v1/auth/login').flush(root);
    expect(auth.isSuperAdmin()).toBe(true);
    expect(auth.can('outlets', 'delete')).toBe(true);
  });

  it('logout forgets the user even if the server call fails', () => {
    logIn();
    let done = false;
    auth.logout().subscribe(() => (done = true));
    http.expectOne('/api/v1/auth/logout').flush({}, { status: 500, statusText: 'Server Error' });

    expect(done).toBe(true);
    expect(auth.isLoggedIn()).toBe(false);
  });
});
