import { AbstractControl, ValidationErrors } from '@angular/forms';

// Shapes of bakery-golang's /api/v1/customers endpoints, and small pure
// helpers the customer pages share.

/** Optional fields are "" when not set. */
export interface Customer {
  id: number;
  name: string;
  phone: string; // digits with an optional leading "+", e.g. "081234567890"
  email: string;
  birth_date: string; // YYYY-MM-DD
  loyalty_points: number; // read-only: changed by sales later
  notes: string;
  created_at: string;
  updated_at: string;
}

/** Body of POST /customers and PUT /customers/:id (PUT replaces every field). */
export interface CustomerInput {
  name: string;
  phone: string;
  email: string;
  birth_date: string;
  notes: string;
}

/** GET /customers: up to `limit` matches by name; has_more says there are more. */
export interface CustomerPage {
  customers: Customer[];
  has_more: boolean;
}

/** Same rules as the backend. */
export const MAX_NAME_LENGTH = 100;
export const MAX_EMAIL_LENGTH = 254;
export const MAX_NOTES_LENGTH = 1000;
export const OLDEST_BIRTH_DATE = '1900-01-01';

/** How many customers the list page asks for (the backend's default). */
export const CUSTOMER_PAGE_SIZE = 50;

const PHONE_PATTERN = /^\+?[0-9]{6,15}$/;

/** Removes what people type between digit groups: "(0812) 3456-7890" -> "081234567890". */
export function normalizePhone(phone: string): string {
  return phone.trim().replace(/[ .()-]/g, '');
}

/** Optional phone: 6 to 15 digits, optionally starting with "+", once separators are removed. */
export function phoneValidator(control: AbstractControl<string>): ValidationErrors | null {
  const phone = normalizePhone(control.value ?? '');
  return phone === '' || PHONE_PATTERN.test(phone) ? null : { phone: true };
}

/** Today in the browser's time zone, as YYYY-MM-DD. */
export function today(now = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** Optional birth date (YYYY-MM-DD from an <input type="date">): from 1900-01-01 to today. */
export function birthDateValidator(control: AbstractControl<string>): ValidationErrors | null {
  const date = control.value ?? '';
  if (date === '') {
    return null;
  }
  return /^\d{4}-\d{2}-\d{2}$/.test(date) && date >= OLDEST_BIRTH_DATE && date <= today()
    ? null
    : { birthDate: true };
}
