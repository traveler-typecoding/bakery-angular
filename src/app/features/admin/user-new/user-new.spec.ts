import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';

import { Role } from '../access.models';
import { UserNew } from './user-new';

const roles: Role[] = [
  {
    id: 1,
    code: 'super_admin',
    name: 'Super Admin',
    built_in: true,
    user_count: 1,
    permissions: [],
  },
  { id: 2, code: 'staff', name: 'Staff', built_in: false, user_count: 0, permissions: [] },
];

describe('UserNew', () => {
  let fixture: ComponentFixture<UserNew>;
  let http: HttpTestingController;
  let el: HTMLElement;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [UserNew],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(UserNew);
    el = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
    http.expectOne('/api/v1/admin/roles').flush({ roles });
    await settle();
  });

  afterEach(() => http.verify());

  async function settle(): Promise<void> {
    fixture.detectChanges();
    await fixture.whenStable();
  }

  function type(selector: string, value: string): void {
    const input = el.querySelector<HTMLInputElement>(selector)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
  }

  function submit(): void {
    el.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
  }

  it('offers editable roles only and suggests a username', async () => {
    expect([...el.querySelectorAll('.role-option span')].map((s) => s.textContent)).toEqual([
      'Staff',
    ]);
    type('#full-name', 'Lucky Wijaya');
    await settle();
    expect(el.querySelector<HTMLInputElement>('#username')!.value).toBe('lucky.wijaya');
  });

  it('sends nothing while the form is invalid', async () => {
    submit();
    await settle();
    expect(el.textContent).toContain('Full name is required');
    http.expectNone('/api/v1/admin/users');
  });

  it('creates the user and opens their page', async () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    type('#full-name', 'Lucky');
    type('#employee-no', 'EMP-0002');
    type('#hire-date', '2026-01-05');
    type('#password', 'luckypass1');
    type('#confirm', 'luckypass1');
    el.querySelector<HTMLInputElement>('.role-option input')!.click();
    await settle();
    submit();

    const req = http.expectOne('/api/v1/admin/users');
    expect(req.request.body).toEqual({
      username: 'lucky',
      password: 'luckypass1',
      full_name: 'Lucky',
      employee_no: 'EMP-0002',
      hire_date: '2026-01-05',
      roles: ['staff'],
    });
    req.flush({ id: 9 });
    expect(navigate).toHaveBeenCalledWith(['/admin/users', 9]);
  });

  it('shows the backend error, e.g. a taken username', async () => {
    type('#full-name', 'Lucky');
    type('#employee-no', 'EMP-0002');
    type('#password', 'luckypass1');
    type('#confirm', 'luckypass1');
    await settle();
    submit();
    http
      .expectOne('/api/v1/admin/users')
      .flush(
        { error: 'username "lucky" is already taken', request_id: 'x' },
        { status: 409, statusText: 'Conflict' },
      );
    await settle();
    expect(el.textContent).toContain('Username "lucky" is already taken.');
  });
});
