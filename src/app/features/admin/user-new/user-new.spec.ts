import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';

import { Outlet, Position } from '../../org/org.models';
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

const outlet = (id: number, code: string, name: string, is_active: boolean): Outlet => ({
  id,
  code,
  name,
  address: '',
  is_active,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
});
const outlets: Outlet[] = [
  outlet(3, 'JKT-01', 'Jakarta Central', true),
  outlet(5, 'OLD', 'Closed Store', false),
];
const positions: Position[] = [
  { id: 4, code: 'baker', name: 'Baker', is_active: true },
  { id: 6, code: 'courier', name: 'Courier', is_active: false },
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
    http.expectOne('/api/v1/outlets').flush({ outlets });
    http.expectOne('/api/v1/positions').flush({ positions });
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

  function submit(): Event {
    const event = new Event('submit', { cancelable: true });
    el.querySelector('form')!.dispatchEvent(event);
    return event;
  }

  function choose(selector: string, text: string): void {
    const select = el.querySelector<HTMLSelectElement>(selector)!;
    select.selectedIndex = [...select.options].findIndex((o) => o.text.trim() === text);
    select.dispatchEvent(new Event('change'));
  }

  function options(selector: string): string[] {
    return [...el.querySelectorAll<HTMLOptionElement>(`${selector} option`)].map((o) =>
      o.text.trim(),
    );
  }

  function fillRequired(): void {
    type('#full-name', 'Lucky');
    type('#employee-no', 'EMP-0002');
    type('#password', 'luckypass1');
    type('#confirm', 'luckypass1');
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
      outlet_id: null,
      position_id: null,
    });
    req.flush({ id: 9 });
    expect(navigate).toHaveBeenCalledWith(['/admin/users', 9]);
  });

  it('offers active outlets and positions only', () => {
    expect(options('#outlet')).toEqual(['— None —', 'Jakarta Central (JKT-01)']);
    expect(options('#position')).toEqual(['— None —', 'Baker']);
  });

  it('sends the chosen outlet and position', async () => {
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    fillRequired();
    choose('#outlet', 'Jakarta Central (JKT-01)');
    choose('#position', 'Baker');
    await settle();
    expect(submit().defaultPrevented).toBe(true);

    const req = http.expectOne('/api/v1/admin/users');
    expect(req.request.body).toMatchObject({ outlet_id: 3, position_id: 4 });
    req.flush({ id: 9 });
  });

  it('needs both outlet and position, or neither', async () => {
    fillRequired();
    choose('#outlet', 'Jakarta Central (JKT-01)');
    await settle();
    submit();
    await settle();
    expect(el.textContent).toContain('Choose both an outlet and a position, or neither.');
    http.expectNone('/api/v1/admin/users');

    choose('#outlet', '— None —');
    await settle();
    expect(el.textContent).not.toContain('Choose both an outlet and a position');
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
