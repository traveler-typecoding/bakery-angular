import { FormControl } from '@angular/forms';

import {
  CODE_PATTERN,
  conversion,
  greaterThanZero,
  suggestCode,
  plainNumber,
  PRICE_PATTERN,
  SKU_PATTERN,
  TO_BASE_PATTERN,
  UNIT_CODE_PATTERN,
} from './inventory.models';

describe('inventory models', () => {
  it('drops trailing zeros from decimal strings', () => {
    expect(plainNumber('1000.000000')).toBe('1000');
    expect(plainNumber('0.500000')).toBe('0.5');
    expect(plainNumber('15000.50')).toBe('15000.5');
    expect(plainNumber('100')).toBe('100');
    expect(plainNumber(null)).toBe('');
  });

  it('describes a unit conversion', () => {
    expect(conversion('kg', 'mass', '1000.000000')).toBe('1 kg = 1000 g');
    expect(conversion('L', 'volume', '1000')).toBe('1 l = 1000 ml');
    expect(conversion('dozen', 'count', '12')).toBe('1 dozen = 12 pcs');
    expect(conversion('kg', 'mass', 'abc')).toBe('');
    expect(conversion('', 'mass', '1')).toBe('');
  });

  it('checks to_base is greater than 0', () => {
    expect(greaterThanZero(new FormControl('0.000', { nonNullable: true }))).toEqual({
      greaterThanZero: true,
    });
    expect(greaterThanZero(new FormControl('0.5', { nonNullable: true }))).toBeNull();
    expect(greaterThanZero(new FormControl('', { nonNullable: true }))).toBeNull();
  });

  it('suggests category codes the backend accepts', () => {
    expect(suggestCode('Bread')).toBe('BREAD');
    expect(suggestCode(' Kue & Roti ')).toBe('KUE-ROTI');
    expect(suggestCode('Packaging Materials Extra')).toBe('PACKAGING-MATERIALS');
    for (const name of ['Bread', 'Kue & Roti', 'Packaging Materials Extra']) {
      expect(CODE_PATTERN.test(suggestCode(name))).toBe(true);
    }
  });

  it('matches the backend patterns', () => {
    expect(UNIT_CODE_PATTERN.test('kg')).toBe(true);
    expect(UNIT_CODE_PATTERN.test('1kg')).toBe(false);
    expect(SKU_PATTERN.test('flr-001')).toBe(true);
    expect(SKU_PATTERN.test('FLR 001')).toBe(false);
    expect(TO_BASE_PATTERN.test('0.000001')).toBe(true);
    expect(TO_BASE_PATTERN.test('0.0000001')).toBe(false);
    expect(PRICE_PATTERN.test('15000.50')).toBe(true);
    expect(PRICE_PATTERN.test('1.005')).toBe(false);
    expect(PRICE_PATTERN.test('-1')).toBe(false);
  });
});
