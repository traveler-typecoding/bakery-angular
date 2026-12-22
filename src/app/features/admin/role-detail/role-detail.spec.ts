import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { Permission, Role } from '../access.models';
import { RoleDetail } from './role-detail';

const catalog: Permission[] = (['create', 'read', 'update', 'delete'] as const).map((action) => ({
  code: `outlets.${action}`,
  resource: 'outlets',
  action,
  description: '',
}));
const staff: Role = {
  id: 2,
  code: 'staff',
  name: 'Staff',
  built_in: false,
  user_count: 1,
  permissions: ['outlets.read'],
};

describe('RoleDetail', () => {
  let fixture: ComponentFixture<RoleDetail>;
  let http: HttpTestingController;
  let el: HTMLElement;

  async function open(role: Role): Promise<void> {
    TestBed.configureTestingModule({
      imports: [RoleDetail],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(RoleDetail);
    fixture.componentRef.setInput('id', String(role.id));
    el = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
    http.expectOne(`/api/v1/admin/roles/${role.id}`).flush(role);
    http.expectOne('/api/v1/admin/permissions').flush({ permissions: catalog });
    await fixture.whenStable();
  }

  function box(label: string): HTMLInputElement {
    return el.querySelector(`input[aria-label="${label}"]`) as HTMLInputElement;
  }

  function button(text: string): HTMLButtonElement {
    return [...el.querySelectorAll('button')].find(
      (b) => b.textContent?.trim() === text,
    ) as HTMLButtonElement;
  }

  afterEach(() => http.verify());

  it('ticks the saved permissions and saves the new set', async () => {
    await open(staff);
    expect(box('Read Outlets').checked).toBe(true);
    expect(box('Create Outlets').checked).toBe(false);
    expect(button('Save permissions').disabled).toBe(true);

    box('Create Outlets').click();
    fixture.detectChanges();
    await fixture.whenStable();
    button('Save permissions').click();

    const req = http.expectOne('/api/v1/admin/roles/2/permissions');
    expect(req.request.body).toEqual({ permissions: ['outlets.create', 'outlets.read'] });
    req.flush({ ...staff, permissions: ['outlets.create', 'outlets.read'] });
  });

  it('"All" ticks the whole row', async () => {
    await open(staff);
    box('All Outlets').click();
    fixture.detectChanges();
    await fixture.whenStable();
    expect(['Create', 'Read', 'Update', 'Delete'].every((a) => box(`${a} Outlets`).checked)).toBe(
      true,
    );
  });

  it("can't delete a group that users still hold", async () => {
    await open(staff);
    expect(button('Delete group').disabled).toBe(true);
    expect(el.textContent).toContain('Still given to 1 user');
  });

  it('renames the group with Angular, not a browser form submit', async () => {
    await open(staff);
    const input = el.querySelector<HTMLInputElement>('#role-name')!;
    input.value = 'Store Staff';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    await fixture.whenStable();

    // A native submit would reload the page; Angular's ngSubmit sends the PUT.
    const submit = new Event('submit', { cancelable: true });
    el.querySelector('form.rename')!.dispatchEvent(submit);
    expect(submit.defaultPrevented).toBe(true);

    const req = http.expectOne('/api/v1/admin/roles/2');
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ name: 'Store Staff' });
    req.flush({ ...staff, name: 'Store Staff' });
    fixture.detectChanges();
    await fixture.whenStable();
    expect(el.textContent).toContain('Name saved.');
  });

  it('opens from the route /admin/roles/:id', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(
          [{ path: 'admin/roles/:id', component: RoleDetail }],
          withComponentInputBinding(),
        ),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/admin/roles/2', RoleDetail);
    harness.detectChanges();
    // The :id route parameter reached the component as its input.
    http.expectOne('/api/v1/admin/roles/2').flush(staff);
    http.expectOne('/api/v1/admin/permissions').flush({ permissions: catalog });
    harness.detectChanges();
    await harness.fixture.whenStable();
    expect(harness.routeNativeElement?.querySelector('h1')?.textContent).toBe('Staff');
  });

  it('shows the built-in Super Admin group read-only', async () => {
    await open({
      id: 1,
      code: 'super_admin',
      name: 'Super Admin',
      built_in: true,
      user_count: 1,
      permissions: [],
    });
    expect(el.textContent).toContain('built-in Super Admin group');
    expect(el.querySelector('table')).toBeNull();
    expect(button('Delete group')).toBeUndefined();
  });
});
