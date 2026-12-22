# bakery-angular

Angular frontend for the Bakery system. Owns its source, Dockerfile, and nginx
config. Orchestrated by the `bakery-infra` repo. Talks to `bakery-golang`
through `/api/v1`.

Angular 22 (standalone components, signals, zoneless), Node 24.22.x (`.nvmrc`).

## Layout

```
.
├── Dockerfile                  # multi-stage: dev (ng serve) / build / prod (nginx)
├── nginx.conf                  # SPA routing + /api proxy to the backend (prod)
├── proxy.conf.mjs              # /api proxy for ng serve (dev)
├── angular.json, package.json, tsconfig*.json
└── src/
    ├── index.html, main.ts, styles.scss   # styles.scss: colors, .card, inputs, buttons
    └── app/
        ├── app.ts, app.config.ts, app.routes.ts
        ├── core/                          # app-wide services, not pages
        │   ├── api.ts                     # API_BASE = '/api/v1'
        │   ├── api-error.ts               # apiErrorMessage(): backend error -> text for the user
        │   ├── layout/shell.*             # top bar + navigation around logged-in pages
        │   └── auth/
        │       ├── auth.service.ts        # login, refresh, logout, current user, can() (signals)
        │       ├── auth.interceptor.ts    # adds Bearer token, refreshes once on 401
        │       ├── auth.guards.ts         # authGuard, guestGuard, superAdminGuard
        │       └── auth.models.ts         # User, TokenResponse
        └── features/                      # one folder per page / business area
            ├── login/                     # /login
            ├── home/                      # /
            └── admin/                     # /admin/... groups, permissions, user access
```

New pages go under `features/` and are lazy-loaded. Pages for logged-in users
are children of the shell route in `app.routes.ts`, which already applies
`authGuard`. Route parameters arrive as component inputs
(`withComponentInputBinding`), e.g. `id = input.required<string>()` for `:id`.
Shared classes (`.card`, `.table`, `.badge`, `.alert`, `.page-header`,
`button.primary` / `.danger`) live in `src/styles.scss`, so component styles
stay under the 4 kB budget.

## Permissions in the UI

`AuthService.can('outlets', 'create')` tells whether the logged-in user may do
something; a `super_admin` may do everything (`isSuperAdmin()`). Use it only
to show or hide buttons and links: the backend checks every request itself.
Permission changes reach the user when their access token is refreshed (at
most 15 minutes).

## Access management (super admins only)

The **Groups** and **Users** links in the top bar appear for `super_admin`
users; `superAdminGuard` sends everyone else from `/admin` to the home page.

| Page | What it does |
|---|---|
| `/admin/roles` | All groups (user and permission counts) and a form to create one. The code is suggested from the name and can't change later. |
| `/admin/roles/:id` | Rename the group, tick its permissions (create/read/update/delete per data type, "All" per row), delete it once no user holds it. The built-in Super Admin group is read-only. |
| `/admin/users` | All users with their groups and status, with a search box and **New user**. |
| `/admin/users/new` | Create a user: full name, employee number, hire date, username (suggested from the name), password, and optional groups. Creates the employee record and the login together. |
| `/admin/users/:id` | **Account**: full name, username, "Can log in" (you can't turn off your own). **Password**: set a new one; the user is logged out everywhere. **Groups**: tick the user's groups. **Permissions**: per permission choose **From groups**, **Allow** or **Deny**; ✓/✕ shows the result, including unsaved changes. Each section saves on its own. |

The API is in bakery-golang (`/api/v1/admin/...`); the backend calls groups
`roles`. Groups and their permissions are the same everywhere, for all outlets.

## How login works

- **Login:** `POST /api/v1/auth/login` returns the access token and user. The
  token is kept **in memory only** (a signal in `AuthService`), never in
  localStorage. The backend also sets the `refresh_token` HttpOnly cookie,
  which JavaScript can't read; the browser sends it to `/api/v1/auth/*` by itself.
- **API calls:** `authInterceptor` adds `Authorization: Bearer <token>` to
  every `/api/v1` request. If the backend answers 401 (the token lasts 15 minutes),
  it calls `/auth/refresh` once and retries. If that fails, the user goes to `/login`.
- **Page reload:** the in-memory token is gone, so the app calls
  `/auth/refresh` before showing the first page (`provideAppInitializer`).
  A valid cookie logs the user straight back in.
- **Logout:** `POST /api/v1/auth/logout` revokes the session and clears the
  cookie; the app forgets the user even if that call fails.

## Run locally (without Docker for the frontend)

Needs the backend on `http://localhost:8080` (compose stack or `go run ./cmd/server`).

```cmd
npm install
npm start          :: http://localhost:4200, /api proxied to localhost:8080
npm test           :: unit tests (Vitest)
npm run build      :: production build in dist/bakery-angular/browser
```

To point the dev proxy somewhere else: `set API_PROXY_TARGET=http://host:port` before `npm start`.

Debugging: the access token is in the login/refresh response (DevTools →
Network). The refresh cookie is under DevTools → Application → Cookies, path
`/api/v1/auth`.

## Run in Docker

Normally via the full stack in `bakery-infra` (`docker compose up --build`),
which serves the prod build with nginx on `http://localhost:4200`.
nginx forwards `/api/` to the backend without changing the path.

Standalone:

```bash
docker build --target prod -t bakery-angular:local .
docker run --rm -p 4200:80 bakery-angular:local   # needs a "backend" host for /api
```

## Image publishing

CI builds the `prod` target and pushes a tagged image; `bakery-infra`
references it via `FRONTEND_IMAGE`.

```bash
docker build --target prod -t registry.example.com/bakery/angular:<tag> .
docker push registry.example.com/bakery/angular:<tag>
```
