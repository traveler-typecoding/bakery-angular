import { AbstractControl, ValidationErrors } from '@angular/forms';

// Shapes of bakery-golang's /api/v1/suppliers, /units, /item-categories and
// /items endpoints, and small pure helpers their pages share.
//
// Decimal values (to_base, selling_price, reorder_level) travel as strings,
// e.g. "1000.000000", so no precision is lost in a JavaScript number.

/** Phone, email and address are the company's; contact_* is its one PIC. Optional fields are "" when not set. */
export interface Supplier {
  id: number;
  code: string; // e.g. "TPG", always upper case
  name: string;
  phone: string;
  email: string;
  address: string;
  contact_name: string;
  contact_phone: string;
  notes: string;
  is_active: boolean;
}

/** Body of POST /suppliers (new suppliers are active). */
export interface NewSupplier {
  code: string;
  name: string;
  phone: string;
  email: string;
  address: string;
  contact_name: string;
  contact_phone: string;
  notes: string;
}

/** Body of PUT /suppliers/:id. */
export interface SupplierUpdate extends NewSupplier {
  is_active: boolean;
}

export type Dimension = 'mass' | 'volume' | 'count';

/** Units convert within a dimension, to its base unit (to_base 1). */
export const DIMENSIONS: readonly { value: Dimension; label: string; base: string }[] = [
  { value: 'mass', label: 'Mass', base: 'g' },
  { value: 'volume', label: 'Volume', base: 'ml' },
  { value: 'count', label: 'Count', base: 'pcs' },
];

export interface Unit {
  id: number;
  code: string; // e.g. "kg", always lower case
  name: string;
  dimension: Dimension;
  to_base: string; // decimal, e.g. "1000.000000" for kg
  is_active: boolean;
  item_count: number; // items with this base unit
}

/** Body of POST /units (new units are active). */
export interface NewUnit {
  code: string;
  name: string;
  dimension: Dimension;
  to_base: string;
}

/** Body of PUT /units/:id. */
export interface UnitUpdate extends NewUnit {
  is_active: boolean;
}

export interface ItemCategory {
  id: number;
  code: string; // e.g. "BRD", always upper case
  name: string;
  is_active: boolean;
  item_count: number;
}

/** Body of POST /item-categories (new categories are active). */
export interface NewItemCategory {
  code: string;
  name: string;
}

/** Body of PUT /item-categories/:id. */
export interface ItemCategoryUpdate extends NewItemCategory {
  is_active: boolean;
}

export type ItemType = 'raw_material' | 'semi_finished' | 'finished_good' | 'packaging';

export const ITEM_TYPES: readonly { value: ItemType; label: string }[] = [
  { value: 'raw_material', label: 'Raw material' },
  { value: 'semi_finished', label: 'Semi-finished' },
  { value: 'finished_good', label: 'Finished good' },
  { value: 'packaging', label: 'Packaging' },
];

export interface Item {
  id: number;
  sku: string; // always upper case
  name: string;
  item_type: ItemType;
  category_id: number | null;
  category_name: string; // "" when none
  base_unit_id: number;
  base_unit_code: string;
  base_unit_name: string;
  is_sellable: boolean;
  selling_price: string | null; // decimal
  tax_rate_code: string; // "" when not set; not edited in the app yet
  shelf_life_days: number | null;
  reorder_level: string | null; // decimal, in the base unit
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

/** GET/POST/PUT /items/:id answer with the item and whether it is in use. */
export interface ItemDetail extends Item {
  /** Stock movements, recipes or sales refer to it: its base unit is fixed and it can't be deleted. */
  in_use: boolean;
}

/** Body of POST /items (new items are active). */
export interface NewItem {
  sku: string;
  name: string;
  item_type: ItemType;
  category_id: number | null;
  base_unit_id: number;
  is_sellable: boolean;
  selling_price: string | null;
  tax_rate_code: string;
  shelf_life_days: number | null;
  reorder_level: string | null;
}

/** Body of PUT /items/:id. */
export interface ItemUpdate extends NewItem {
  is_active: boolean;
}

/** GET /items/options: every unit, category and supplier, active and inactive, for the item pages. */
export interface ItemOptions {
  units: { id: number; code: string; name: string; dimension: Dimension; is_active: boolean }[];
  categories: { id: number; code: string; name: string; is_active: boolean }[];
  suppliers: { id: number; code: string; name: string; is_active: boolean }[];
}

/** One supplier an item can be bought from (GET /items/:id/suppliers), main supplier first. */
export interface SupplierLink {
  id: number;
  supplier_id: number;
  supplier_code: string;
  supplier_name: string;
  supplier_is_active: boolean;
  supplier_sku: string; // "Supplier's item code": the supplier's own code for the item; "" when not set
  is_preferred: boolean; // the item's main supplier
  note: string;
  created_at: string;
}

/** Body of PUT /items/:id/suppliers/:linkId. */
export interface SupplierLinkUpdate {
  supplier_sku: string;
  is_preferred: boolean;
  note: string;
}

/** Body of POST /items/:id/suppliers. */
export interface NewSupplierLink extends SupplierLinkUpdate {
  supplier_id: number;
}

/** One item a supplier is linked to (GET /suppliers/:id/items). */
export interface SuppliedItem {
  link_id: number;
  item_id: number;
  sku: string;
  name: string;
  item_is_active: boolean;
  supplier_sku: string;
  is_preferred: boolean;
}

/** Same rules as the backend. Unit codes are lower-cased and SKUs upper-cased before sending. */
export const UNIT_CODE_PATTERN = /^[A-Za-z][A-Za-z0-9_]{0,19}$/;
/** Category and supplier codes; upper-cased before sending. */
export const CODE_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_-]{1,19}$/;
export const SKU_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{1,39}$/;
export const PHONE_PATTERN = /^[0-9+() .-]{3,30}$/;
export const TO_BASE_PATTERN = /^\d{1,12}(\.\d{1,6})?$/; // numeric(18,6)
export const PRICE_PATTERN = /^\d{1,16}(\.\d{1,2})?$/; // numeric(18,2)
export const REORDER_LEVEL_PATTERN = /^\d{1,14}(\.\d{1,4})?$/; // numeric(18,4)
export const WHOLE_NUMBER_PATTERN = /^\d+$/;
export const MAX_NAME_LENGTH = 100;
export const MAX_ADDRESS_LENGTH = 500;
export const MAX_EMAIL_LENGTH = 254;
export const MAX_NOTES_LENGTH = 1000;
export const MAX_LINK_NOTE_LENGTH = 500;
export const MAX_SUPPLIER_SKU_LENGTH = 50;
export const MIN_SHELF_LIFE_DAYS = 1;
export const MAX_SHELF_LIFE_DAYS = 3650;

/** Form validator: an empty value or a number greater than 0 (to_base). */
export function greaterThanZero(control: AbstractControl<string>): ValidationErrors | null {
  const value = control.value?.trim() ?? '';
  return value === '' || Number(value) > 0 ? null : { greaterThanZero: true };
}

/** A decimal string without trailing zeros: "1000.000000" -> "1000", "0.500" -> "0.5". */
export function plainNumber(value: string | null): string {
  if (!value) {
    return '';
  }
  return value.includes('.') ? value.replace(/0+$/, '').replace(/\.$/, '') : value;
}

/** Suggests a category or supplier code from its name: "Sweet Bread" -> "SWEET-BREAD". */
export function suggestCode(name: string): string {
  return name
    .toUpperCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Z0-9]+/g, '-')
    .replace(/^-+/, '')
    .slice(0, 20)
    .replace(/-+$/, '');
}

export function dimensionLabel(dimension: Dimension): string {
  return DIMENSIONS.find((d) => d.value === dimension)?.label ?? dimension;
}

export function itemTypeLabel(type: ItemType): string {
  return ITEM_TYPES.find((t) => t.value === type)?.label ?? type;
}

/** "1 kg = 1000 g"; "" while to_base isn't a valid number yet. */
export function conversion(code: string, dimension: Dimension, toBase: string): string {
  const base = DIMENSIONS.find((d) => d.value === dimension)?.base;
  if (!code || !base || !TO_BASE_PATTERN.test(toBase)) {
    return '';
  }
  return `1 ${code.toLowerCase()} = ${plainNumber(toBase)} ${base}`;
}

/** Sorts by name (then code, if there is one), like the backend lists. */
export function byName<T extends { name: string; code?: string }>(a: T, b: T): number {
  return a.name.localeCompare(b.name) || (a.code ?? '').localeCompare(b.code ?? '');
}
