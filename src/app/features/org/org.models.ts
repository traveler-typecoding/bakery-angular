// Shapes of bakery-golang's /api/v1/outlets and /api/v1/positions endpoints,
// and small pure helpers the outlet and position pages share.

export interface Outlet {
  id: number;
  code: string; // e.g. "JKT-01", always upper case
  name: string;
  address: string; // "" when not set
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

/** Body of POST /outlets (new outlets are active). */
export interface NewOutlet {
  code: string;
  name: string;
  address: string;
}

/** Body of PUT /outlets/:id. */
export interface OutletUpdate extends NewOutlet {
  is_active: boolean;
}

export interface Position {
  id: number;
  code: string; // e.g. "store_manager"
  name: string;
  is_active: boolean;
}

/** Body of POST /positions (new positions are active). */
export interface NewPosition {
  code: string;
  name: string;
}

/** Body of PUT /positions/:id. */
export interface PositionUpdate extends NewPosition {
  is_active: boolean;
}

/** Same rules as the backend. Outlet codes are upper-cased before checking. */
export const OUTLET_CODE_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_-]{1,19}$/;
export const POSITION_CODE_PATTERN = /^[a-z][a-z0-9_]{1,49}$/;
export const MAX_NAME_LENGTH = 100;
export const MAX_ADDRESS_LENGTH = 500;

/** Suggests an outlet code from its name: "Jakarta Central" -> "JAKARTA-CENTRAL". */
export function suggestOutletCode(name: string): string {
  return name
    .toUpperCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Z0-9]+/g, '-')
    .replace(/^-+/, '')
    .slice(0, 20)
    .replace(/-+$/, '');
}

/** Suggests a position code from its name: "Store Manager" -> "store_manager". */
export function suggestPositionCode(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^[^a-z]+/, '')
    .slice(0, 50)
    .replace(/_+$/, '');
}

/** Sorts like the backend: by name, then code. */
export function byName<T extends { name: string; code: string }>(a: T, b: T): number {
  return a.name.localeCompare(b.name) || a.code.localeCompare(b.code);
}
