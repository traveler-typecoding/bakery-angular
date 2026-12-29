import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { Permission, Role, UserAccess } from '../access.models';
import { UserDetail } from './user-detail';

const catalog: Permission[] = [
  { code: 'outlets.create', resource: 'outlets', action: 'create', description: '' },
  { code: 'outlets.read', resource: 'outlets', action: 'read', description: '' },
  { code: 'employees.read', resource: 'employees', action: 'read', description: '' },
];
const roles: Role[] = [
  {
    id: 1,
    code: 'super_admin',
    name: 'Super Admin',
    built_in: true,
    user_count: 1,
    permissions: [],
  },
  {
    id: 2,
    code: 'staff',
    name: 'Staff',
    built_in: false,
    user_count: 1,
    permissions: ['outlets.read', 'employees.read'],
  },
  {
    id: 3,
    code: 'manager',
    name: 'Manager',
    built_in: false,
    user_count: 0,
    permissions: ['outlets.create'],
  },
];
const lucky: UserAccess = {
  id: 7,
  username: 'lucky',
  full_name: 'Lucky',
  employee_no: 'EMP-0002',
  hire_date: '2026-01-05',
  is_active: true,
  login_active: true,
  employee_active: true,
  roles: ['staff'],
  is_super_admin: false,
  overrides: [],
  permissions: ['employees.read', 'outlets.read'],
  job_history: [],
  assignments: [
    {
      id: 11,
      outlet_id: 3,
      outlet_code: 'JKT-01',
      outlet_name: 'Jakarta Central',
      position_id: 4,
      position_code: 'baker',
      position_name: 'Baker',
      is_primary: true,
      valid_from: '2026-01-05',
      valid_to: null,
      change_reason: 'hire',
      note: '',
    },
  ],
};

describe('UserDetail', () => {
  let fixture: ComponentFixture<UserDetail>;
  let http: HttpTestingController;
  let el: HTMLElement;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [UserDetail],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(UserDetail);
    fixture.componentRef.setInput('id', '7');
    el = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
    http.expectOne('/api/v1/admin/users/7').flush(lucky);
    http.expectOne('/api/v1/admin/roles').flush({ roles });
    http.expectOne('/api/v1/admin/permissions').flush({ permissions: catalog });
    await fixture.whenStable();
    // The Outlet and position card loads what can be chosen.
    http.expectOne('/api/v1/outlets').flush({ outlets: [] });
    http.expectOne('/api/v1/positions').flush({ positions: [] });
    await fixture.whenStable();
  });

  afterEach(() => http.verify());

  function select(label: string): HTMLSelectElement {
    return el.querySelector(`select[aria-label="${label}"]`) as HTMLSelectElement;
  }

  function result(label: string): string {
    return select(label).parentElement?.querySelector('.result')?.textContent?.trim() ?? '';
  }

  function button(text: string): HTMLButtonElement {
    return [...el.querySelectorAll('button')].find(
      (b) => b.textContent?.trim() === text,
    ) as HTMLButtonElement;
  }

  it('shows the user’s outlet and position card', () => {
    const cells = [...el.querySelectorAll('app-user-jobs table:not(.history) td')].map((td) =>
      td.textContent?.replace(/\s+/g, ' ').trim(),
    );
    expect(cells).toEqual([
      'Baker Main job',
      'Jakarta Central (JKT-01)',
      '2026-01-05',
      '—',
      'Hire',
    ]);
  });

  it('lists editable roles only, with the user’s ticked', () => {
    const labels = [...el.querySelectorAll('.role-option strong')].map((s) => s.textContent);
    expect(labels).toEqual(['Staff', 'Manager']);
    const boxes = el.querySelectorAll<HTMLInputElement>('.role-option input');
    expect([...boxes].map((b) => b.checked)).toEqual([true, false]);
  });

  it('previews overrides and saves them', async () => {
    expect(result('Create Outlets')).toBe('✕');
    expect(result('Read Employees')).toBe('✓');

    // Lucky may also create outlets, but may not read employees.
    select('Create Outlets').value = 'allow';
    select('Create Outlets').dispatchEvent(new Event('change'));
    select('Read Employees').value = 'deny';
    select('Read Employees').dispatchEvent(new Event('change'));
    fixture.detectChanges();
    await fixture.whenStable();

    expect(result('Create Outlets')).toBe('✓');
    expect(result('Read Employees')).toBe('✕');
    expect(result('Read Outlets')).toBe('✓');

    const save = button('Save permissions');
    expect(save.disabled).toBe(false);
    save.click();
    const req = http.expectOne('/api/v1/admin/users/7/permissions');
    expect(req.request.body).toEqual({
      overrides: [
        { permission: 'employees.read', effect: 'deny' },
        { permission: 'outlets.create', effect: 'allow' },
      ],
    });
    req.flush({
      ...lucky,
      overrides: req.request.body.overrides,
      permissions: ['outlets.create', 'outlets.read'],
    });
    fixture.detectChanges();
    await fixture.whenStable();
    expect(button('Save permissions').disabled).toBe(true);
    expect(el.textContent).toContain('Permissions saved.');
  });

  function type(selector: string, value: string): void {
    const input = el.querySelector<HTMLInputElement>(selector)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
  }

  async function settle(): Promise<void> {
    fixture.detectChanges();
    await fixture.whenStable();
  }

  it('edits the account: name, username and login', async () => {
    expect(el.querySelector<HTMLInputElement>('#username')!.value).toBe('lucky');
    expect(button('Save account').disabled).toBe(true);

    type('#full-name', 'Lucky Wijaya');
    const loginBox = el.querySelector<HTMLInputElement>('.check input')!;
    loginBox.click();
    await settle();
    button('Save account').click();

    const req = http.expectOne('/api/v1/admin/users/7');
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({
      username: 'lucky',
      full_name: 'Lucky Wijaya',
      login_active: false,
    });
    req.flush({ ...lucky, full_name: 'Lucky Wijaya', login_active: false, is_active: false });
    await settle();
    expect(el.textContent).toContain('Account saved.');
    expect(button('Save account').disabled).toBe(true);
  });

  it('sets a password only when both fields match', async () => {
    type('#new-password', 'newpass123');
    type('#confirm-password', 'newpass124');
    await settle();
    button('Set password').click();
    await settle();
    expect(el.textContent).toContain("The passwords don't match.");
    http.expectNone('/api/v1/admin/users/7/password');

    type('#confirm-password', 'newpass123');
    await settle();
    button('Set password').click();
    const req = http.expectOne('/api/v1/admin/users/7/password');
    expect(req.request.body).toEqual({ password: 'newpass123' });
    req.flush(null, { status: 204, statusText: 'No Content' });
    await settle();
    expect(el.textContent).toContain('logged out on every device');
    expect(el.querySelector<HTMLInputElement>('#new-password')!.value).toBe('');
  });

  it('previews role changes and saves the role codes', async () => {
    const manager = el.querySelectorAll<HTMLInputElement>('.role-option input')[1];
    manager.click();
    fixture.detectChanges();
    await fixture.whenStable();
    expect(result('Create Outlets')).toBe('✓');

    button('Save roles').click();
    const req = http.expectOne('/api/v1/admin/users/7/roles');
    expect(req.request.body).toEqual({ roles: ['manager', 'staff'] });
    req.flush({ ...lucky, roles: ['manager', 'staff'] });
  });
});
