// Shapes of bakery-golang's /api/v1/admin endpoints (super_admin only), and
// small pure helpers the access pages share.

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
  /** First job from the hire date: both ids, or both null for none. */
  outlet_id: number | null;
  position_id: number | null;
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

/** A position the employee holds at an outlet, now or starting later. */
export interface Assignment {
  id: number;
  outlet_id: number;
  outlet_code: string;
  outlet_name: string;
  position_id: number;
  position_code: string;
  position_name: string;
  /** The main job, used by payroll and reports. At most one at a time. */
  is_primary: boolean;
  valid_from: string; // YYYY-MM-DD, first day of the job
  valid_to: string | null; // YYYY-MM-DD, first day without it; null = open-ended
  change_reason: ChangeReason;
  note: string;
}

export type ChangeReason =
  'hire' | 'promotion' | 'demotion' | 'transfer' | 'position_change' | 'additional' | 'other';

/** Every change reason with its label, in the order offered. */
export const CHANGE_REASONS: readonly { code: ChangeReason; label: string }[] = [
  { code: 'hire', label: 'Hire' },
  { code: 'promotion', label: 'Promotion' },
  { code: 'demotion', label: 'Demotion' },
  { code: 'transfer', label: 'Transfer' },
  { code: 'position_change', label: 'Position change' },
  { code: 'additional', label: 'Additional job' },
  { code: 'other', label: 'Other (e.g. correction)' },
];

/** Body of POST /admin/users/:id/assignments. */
export interface NewAssignment {
  outlet_id: number;
  position_id: number;
  valid_from: string; // YYYY-MM-DD
  /** Replaces the current main job from valid_from. */
  is_primary: boolean;
  change_reason: ChangeReason;
  note: string;
}

export interface UserAccess extends UserSummary {
  is_super_admin: boolean;
  overrides: Override[];
  /** Effective: roles combined, then overrides. What the next access token carries. */
  permissions: string[];
  /** Jobs that haven't ended, primary first. */
  assignments: Assignment[];
  /** Jobs that have ended (valid_to today or earlier), most recently ended first. */
  job_history: Assignment[];
}

/** One row of a permission table: a resource and its permission code per action. */
export interface ResourceRow {
  resource: string;
  label: string;
  codes: Partial<Record<Action, string>>;
}

/** Arranges the catalog into one row per resource, sorted by resource. */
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
 * otherwise a permission is allowed if any of the given roles grants it.
 * Used to preview unsaved changes on the user page.
 */
export function effectivePermissions(
  roleCodes: ReadonlySet<string>,
  roles: readonly Role[],
  overrides: ReadonlyMap<string, Effect>,
  catalog: readonly Permission[],
): Set<string> {
  const fromRoles = rolePermissions(roleCodes, roles);
  const result = new Set<string>();
  for (const { code } of catalog) {
    const effect = overrides.get(code);
    if (effect === 'allow' || (effect === undefined && fromRoles.has(code))) {
      result.add(code);
    }
  }
  return result;
}

/** Every permission the given roles grant together. */
export function rolePermissions(
  roleCodes: ReadonlySet<string>,
  roles: readonly Role[],
): Set<string> {
  return new Set(roles.filter((r) => roleCodes.has(r.code)).flatMap((r) => r.permissions));
}

/** Same rule as the backend: 2 to 50 lowercase letters, digits or underscores, starting with a letter. */
export const ROLE_CODE_PATTERN = /^[a-z][a-z0-9_]{1,49}$/;

/** Suggests a role code from its name: "Store Manager" -> "store_manager". */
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
