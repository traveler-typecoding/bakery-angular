// Shapes of bakery-golang's /api/v1/admin endpoints (super_admin only), and
// small pure helpers the access pages share. Roles are shown as "Groups".

export type Action = 'create' | 'read' | 'update' | 'delete';

/** Column order of every permission table. */
export const ACTIONS: readonly Action[] = ['create', 'read', 'update', 'delete'];

export interface Permission {
  code: string; // e.g. "outlets.create"
  resource: string;
  action: Action;
  description: string;
}

export interface Role {
  id: number;
  code: string;
  name: string;
  /** super_admin: may do everything, can't be changed or deleted. */
  built_in: boolean;
  user_count: number;
  permissions: string[];
}

export interface UserSummary {
  id: number;
  username: string;
  full_name: string;
  employee_no: string;
  hire_date: string; // YYYY-MM-DD
  /** login_active && employee_active: the user can log in. */
  is_active: boolean;
  login_active: boolean;
  employee_active: boolean;
  roles: string[];
}

/** Body of POST /admin/users. */
export interface NewUser {
  username: string;
  password: string;
  full_name: string;
  employee_no: string;
  hire_date: string; // YYYY-MM-DD
  roles: string[];
}

/** Body of PUT /admin/users/:id. */
export interface UserUpdate {
  username: string;
  full_name: string;
  login_active: boolean;
}

/** Same rules as the backend. */
export const USERNAME_PATTERN = /^[a-z0-9][a-z0-9._-]{2,49}$/;
export const MIN_PASSWORD_LENGTH = 8;
export const MAX_PASSWORD_LENGTH = 72;

/** Suggests a username from a full name: "Lucky Wijaya" -> "lucky.wijaya". */
export function suggestUsername(fullName: string): string {
  return fullName
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '.')
    .replace(/^\.+|\.+$/g, '')
    .slice(0, 50)
    .replace(/\.+$/, '');
}

/** Today in local time as YYYY-MM-DD. */
export function today(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export type Effect = 'allow' | 'deny';

export interface Override {
  permission: string;
  effect: Effect;
}

export interface UserAccess extends UserSummary {
  is_super_admin: boolean;
  overrides: Override[];
  /** Effective: groups combined, then overrides. What the next access token carries. */
  permissions: string[];
}

/** One row of a permission table: a resource and its permission code per action. */
export interface ResourceRow {
  resource: string;
  label: string;
  codes: Partial<Record<Action, string>>;
}

/** Groups the catalog into one row per resource, sorted by resource. */
export function resourceRows(permissions: readonly Permission[]): ResourceRow[] {
  const rows = new Map<string, ResourceRow>();
  for (const p of permissions) {
    let row = rows.get(p.resource);
    if (!row) {
      row = { resource: p.resource, label: label(p.resource), codes: {} };
      rows.set(p.resource, row);
    }
    row.codes[p.action] = p.code;
  }
  return [...rows.values()].sort((a, b) => a.resource.localeCompare(b.resource));
}

/** "item_categories" -> "Item categories" */
export function label(code: string): string {
  const words = code.replace(/_/g, ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/**
 * The same rule as the backend: an override decides for its permission;
 * otherwise a permission is allowed if any of the given groups grants it.
 * Used to preview unsaved changes on the user page.
 */
export function effectivePermissions(
  groupCodes: ReadonlySet<string>,
  roles: readonly Role[],
  overrides: ReadonlyMap<string, Effect>,
  catalog: readonly Permission[],
): Set<string> {
  const fromGroups = groupPermissions(groupCodes, roles);
  const result = new Set<string>();
  for (const { code } of catalog) {
    const effect = overrides.get(code);
    if (effect === 'allow' || (effect === undefined && fromGroups.has(code))) {
      result.add(code);
    }
  }
  return result;
}

/** Every permission the given groups grant together. */
export function groupPermissions(
  groupCodes: ReadonlySet<string>,
  roles: readonly Role[],
): Set<string> {
  return new Set(roles.filter((r) => groupCodes.has(r.code)).flatMap((r) => r.permissions));
}

/** Same rule as the backend: 2 to 50 lowercase letters, digits or underscores, starting with a letter. */
export const ROLE_CODE_PATTERN = /^[a-z][a-z0-9_]{1,49}$/;

/** Suggests a group code from its name: "Store Manager" -> "store_manager". */
export function suggestCode(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^[^a-z]+/, '')
    .replace(/_+$/, '')
    .slice(0, 50)
    .replace(/_+$/, '');
}

/** Whether two sets hold the same values. */
export function sameSet<T>(a: ReadonlySet<T>, b: ReadonlySet<T>): boolean {
  return a.size === b.size && [...a].every((v) => b.has(v));
}

/** Whether two override maps hold the same entries. */
export function sameOverrides(
  a: ReadonlyMap<string, Effect>,
  b: ReadonlyMap<string, Effect>,
): boolean {
  return a.size === b.size && [...a].every(([k, v]) => b.get(k) === v);
}
