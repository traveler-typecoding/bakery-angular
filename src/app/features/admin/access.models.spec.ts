import {
  Effect,
  effectivePermissions,
  label,
  Permission,
  resourceRows,
  Role,
  sameOverrides,
  suggestCode,
} from './access.models';

function perm(resource: string, action: Permission['action']): Permission {
  return { code: `${resource}.${action}`, resource, action, description: '' };
}

const catalog: Permission[] = [
  perm('outlets', 'read'),
  perm('outlets', 'create'),
  perm('employees', 'read'),
  perm('item_categories', 'delete'),
];

function role(code: string, permissions: string[]): Role {
  return { id: 0, code, name: code, built_in: false, user_count: 0, permissions };
}

describe('access.models', () => {
  it('resourceRows arranges the catalog per resource, sorted', () => {
    const rows = resourceRows(catalog);
    expect(rows.map((r) => r.resource)).toEqual(['employees', 'item_categories', 'outlets']);
    expect(rows[2].codes).toEqual({ read: 'outlets.read', create: 'outlets.create' });
    expect(rows[1].label).toBe('Item categories');
  });

  it('label turns codes into words', () => {
    expect(label('create')).toBe('Create');
    expect(label('store_manager')).toBe('Store manager');
  });

  it('effectivePermissions: override wins, else any role grants', () => {
    // Lucky's example: Staff reads outlets and employees; Lucky may also
    // create outlets but may not read employees.
    const roles = [
      role('staff', ['outlets.read', 'employees.read']),
      role('manager', ['item_categories.delete']),
    ];
    const overrides = new Map<string, Effect>([
      ['outlets.create', 'allow'],
      ['employees.read', 'deny'],
    ]);
    const result = effectivePermissions(new Set(['staff']), roles, overrides, catalog);
    expect([...result].sort()).toEqual(['outlets.create', 'outlets.read']);
  });

  it('effectivePermissions with no roles and no overrides is empty', () => {
    expect(
      effectivePermissions(new Set(), [role('staff', ['outlets.read'])], new Map(), catalog).size,
    ).toBe(0);
  });

  it('suggestCode makes a valid code from a name', () => {
    expect(suggestCode('Store Manager')).toBe('store_manager');
    expect(suggestCode('  2nd Shift Baker! ')).toBe('nd_shift_baker');
    expect(suggestCode('Kasir / Cashier')).toBe('kasir_cashier');
    expect(suggestCode('x'.repeat(60))).toHaveLength(50);
  });

  it('sameOverrides compares entries', () => {
    const a = new Map<string, Effect>([['outlets.read', 'allow']]);
    expect(sameOverrides(a, new Map(a))).toBe(true);
    expect(sameOverrides(a, new Map([['outlets.read', 'deny']]))).toBe(false);
  });
});
