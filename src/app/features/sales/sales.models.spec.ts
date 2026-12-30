import { FormControl } from '@angular/forms';

import { birthDateValidator, normalizePhone, phoneValidator, today } from './sales.models';

describe('sales models', () => {
  it('normalizePhone removes spaces, dashes, dots and brackets', () => {
    expect(normalizePhone(' (0812) 3456-78.90 ')).toBe('081234567890');
    expect(normalizePhone('+62 812 3456 7890')).toBe('+6281234567890');
    expect(normalizePhone('')).toBe('');
  });

  it('phoneValidator accepts empty or 6 to 15 digits with an optional leading +', () => {
    const valid = (v: string) => phoneValidator(new FormControl(v, { nonNullable: true })) === null;
    expect(valid('')).toBe(true);
    expect(valid('0812-3456-7890')).toBe(true);
    expect(valid('+62 812 3456 7890')).toBe(true);
    expect(valid('123456')).toBe(true);
    expect(valid('12345')).toBe(false);
    expect(valid('1234567890123456')).toBe(false);
    expect(valid('0812+3456')).toBe(false);
    expect(valid('0812-ABC-999')).toBe(false);
  });

  it('birthDateValidator accepts empty or a date from 1900-01-01 to today', () => {
    const valid = (v: string) =>
      birthDateValidator(new FormControl(v, { nonNullable: true })) === null;
    expect(valid('')).toBe(true);
    expect(valid('1990-04-01')).toBe(true);
    expect(valid('1900-01-01')).toBe(true);
    expect(valid(today())).toBe(true);
    expect(valid('1899-12-31')).toBe(false);
    expect(valid('9999-01-01')).toBe(false);
    expect(valid('01-04-1990')).toBe(false);
  });

  it('today is the local date as YYYY-MM-DD', () => {
    expect(today(new Date(2026, 0, 5, 23, 30))).toBe('2026-01-05');
  });
});
