import {
  OUTLET_CODE_PATTERN,
  POSITION_CODE_PATTERN,
  suggestOutletCode,
  suggestPositionCode,
} from './org.models';

describe('org models', () => {
  it('suggests outlet codes the backend accepts', () => {
    expect(suggestOutletCode('Jakarta Central')).toBe('JAKARTA-CENTRAL');
    expect(suggestOutletCode('  Café #2 ')).toBe('CAFE-2');
    expect(suggestOutletCode('Kelapa Gading Mall Outlet')).toBe('KELAPA-GADING-MALL-O');
    for (const name of ['Jakarta Central', 'Café #2', 'Kelapa Gading Mall Outlet']) {
      expect(OUTLET_CODE_PATTERN.test(suggestOutletCode(name))).toBe(true);
    }
  });

  it('suggests position codes the backend accepts', () => {
    expect(suggestPositionCode('Store Manager')).toBe('store_manager');
    expect(suggestPositionCode('1st Baker')).toBe('st_baker');
    expect(POSITION_CODE_PATTERN.test(suggestPositionCode('Head Baker (Shift A)'))).toBe(true);
  });
});
