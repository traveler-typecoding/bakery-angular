import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { Outlet, Position } from '../../org/org.models';
import { Assignment, today, UserAccess } from '../access.models';
import { UserJobs } from './user-jobs';

const outlet = (id: number, code: string, name: string, is_active: boolean): Outlet => ({
  id,
  code,
  name,
  address: '',
  is_active,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
});
const outlets = [
  outlet(3, 'JKT-01', 'Jakarta Central', true),
  outlet(5, 'BDG-01', 'Bandung', true),
  outlet(6, 'OLD', 'Closed Store', false),
];
const positions: Position[] = [
  { id: 4, code: 'baker', name: 'Baker', is_active: true },
  { id: 7, code: 'store_manager', name: 'Store Manager', is_active: true },
  { id: 8, code: 'courier', name: 'Courier', is_active: false },
];
const bakerJob: Assignment = {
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
};
// Lucky's example: Store Manager in Jakarta (main job) and Baker in Bandung.
const managerJakarta: Assignment = {
  ...bakerJob,
  id: 12,
  position_id: 7,
  position_code: 'store_manager',
  position_name: 'Store Manager',
  valid_from: '2026-06-01',
  change_reason: 'promotion',
};
const bakerBandung: Assignment = {
  ...bakerJob,
  id: 13,
  outlet_id: 5,
  outlet_code: 'BDG-01',
  outlet_name: 'Bandung',
  is_primary: false,
  valid_from: '2026-03-01',
  change_reason: 'additional',
  note: 'Weekend shifts',
};
const endedBakerJakarta: Assignment = { ...bakerJob, valid_to: '2026-06-01' };

const user = (assignments: Assignment[], job_history: Assignment[] = []): UserAccess => ({
  id: 7,
  username: 'lucky',
  full_name: 'Lucky',
  employee_no: 'EMP-0002',
  hire_date: '2026-01-05',
  is_active: true,
  login_active: true,
  employee_active: true,
  roles: [],
  is_super_admin: false,
  overrides: [],
  permissions: [],
  assignments,
  job_history,
});

describe('UserJobs', () => {
  let fixture: ComponentFixture<UserJobs>;
  let http: HttpTestingController;
  let el: HTMLElement;
  let saved: UserAccess[];

  async function setup(assignments: Assignment[], history: Assignment[] = []): Promise<void> {
    TestBed.configureTestingModule({
      imports: [UserJobs],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(UserJobs);
    fixture.componentRef.setInput('user', user(assignments, history));
    saved = [];
    fixture.componentInstance.saved.subscribe((u) => saved.push(u));
    el = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
    http.expectOne('/api/v1/outlets').flush({ outlets });
    http.expectOne('/api/v1/positions').flush({ positions });
    await settle();
  }

  afterEach(() => {
    http.verify();
    vi.restoreAllMocks();
  });

  async function settle(): Promise<void> {
    fixture.detectChanges();
    await fixture.whenStable();
  }

  function select(selector: string): HTMLSelectElement {
    return el.querySelector<HTMLSelectElement>(selector)!;
  }

  function choose(selector: string, text: string): void {
    const s = select(selector);
    s.selectedIndex = [...s.options].findIndex((o) => o.text.trim().startsWith(text));
    s.dispatchEvent(new Event('change'));
  }

  function type(selector: string, value: string): void {
    const input = el.querySelector<HTMLInputElement>(selector)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
  }

  function submit(form: number): Event {
    const event = new Event('submit', { cancelable: true });
    el.querySelectorAll('form')[form].dispatchEvent(event);
    return event;
  }

  function options(selector: string): string[] {
    return [...select(selector).options].map((o) => o.text.trim());
  }

  it('suggests "Hire" for a user without a job, and offers active outlets and positions', async () => {
    await setup([]);
    expect(el.textContent).toContain('No outlet or position yet.');
    expect(options('#job-outlet')).toEqual([
      '— Choose —',
      'Jakarta Central (JKT-01)',
      'Bandung (BDG-01)',
    ]);
    expect(options('#job-position')).toEqual(['— Choose —', 'Baker', 'Store Manager']);
    expect(select('#job-reason').selectedOptions[0].text).toBe('Hire');
    expect(el.querySelector('#end-job')).toBeNull();
  });

  it('gives an existing user their first job', async () => {
    await setup([]);
    choose('#job-outlet', 'Jakarta Central');
    choose('#job-position', 'Baker');
    await settle();
    expect(submit(0).defaultPrevented).toBe(true);

    const req = http.expectOne('/api/v1/admin/users/7/assignments');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      outlet_id: 3,
      position_id: 4,
      valid_from: today(),
      is_primary: true,
      change_reason: 'hire',
      note: '',
    });
    const updated = user([bakerJob]);
    req.flush(updated);
    await settle();
    expect(saved).toEqual([updated]);
    expect(el.textContent).toContain('Job saved.');
    expect(select('#job-outlet').value).toBe(select('#job-outlet').options[0].value);
  });

  function rows(table: string): string[][] {
    return [...el.querySelectorAll(`${table} tbody tr`)].map((tr) =>
      [...tr.querySelectorAll('td')].map((td) => td.textContent!.replace(/\s+/g, ' ').trim()),
    );
  }

  function tickMainJob(): void {
    el.querySelector<HTMLInputElement>('input[type="checkbox"]')!.click();
  }

  it('adds a second job by default once there is a main job (Baker in Bandung)', async () => {
    await setup([managerJakarta]);
    expect(el.querySelector<HTMLInputElement>('input[type="checkbox"]')!.checked).toBe(false);
    expect(select('#job-reason').selectedOptions[0].text).toBe('Additional job');
    expect(el.querySelector('.main-hint')!.textContent).toContain('an extra job');
    const ask = vi.spyOn(window, 'confirm');
    choose('#job-outlet', 'Bandung');
    choose('#job-position', 'Baker');
    await settle();
    submit(0);

    expect(ask).not.toHaveBeenCalled();
    const req = http.expectOne('/api/v1/admin/users/7/assignments');
    expect(req.request.body).toMatchObject({
      outlet_id: 5,
      position_id: 4,
      is_primary: false,
      change_reason: 'additional',
    });
    req.flush(user([managerJakarta, bakerBandung]));
  });

  it('lists several positions at several outlets, main job first', async () => {
    await setup([managerJakarta, bakerBandung]);
    expect(rows('table:not(.history)')).toEqual([
      ['Store Manager Main job', 'Jakarta Central (JKT-01)', '2026-06-01', '—', 'Promotion'],
      ['Baker', 'Bandung (BDG-01)', '2026-03-01', '—', 'Additional job Weekend shifts'],
    ]);
  });

  it('changes the main job after confirming, e.g. a promotion', async () => {
    await setup([bakerJob]);
    tickMainJob();
    await settle();
    expect(el.querySelector('.main-hint')!.textContent).toContain(
      'Baker at Jakarta Central ends on the start date',
    );
    const ask = vi.spyOn(window, 'confirm').mockReturnValue(true);
    choose('#job-outlet', 'Jakarta Central');
    choose('#job-position', 'Store Manager');
    type('#job-from', '2026-06-01');
    choose('#job-reason', 'Promotion');
    type('#job-note', ' Opened second shift ');
    await settle();
    submit(0);

    expect(ask).toHaveBeenCalledWith(
      'Make this the main job? Baker at Jakarta Central ends on 2026-06-01. Other jobs stay as they are.',
    );
    const req = http.expectOne('/api/v1/admin/users/7/assignments');
    expect(req.request.body).toEqual({
      outlet_id: 3,
      position_id: 7,
      valid_from: '2026-06-01',
      is_primary: true,
      change_reason: 'promotion',
      note: 'Opened second shift',
    });
    req.flush(user([managerJakarta], [endedBakerJakarta]));
  });

  it('sends nothing if changing the main job is cancelled', async () => {
    await setup([bakerJob]);
    tickMainJob();
    vi.spyOn(window, 'confirm').mockReturnValue(false);
    choose('#job-outlet', 'Bandung');
    choose('#job-position', 'Store Manager');
    await settle();
    submit(0);
    http.expectNone('/api/v1/admin/users/7/assignments');
  });

  it('shows ended jobs in Job history', async () => {
    await setup([managerJakarta, bakerBandung], [endedBakerJakarta]);
    expect(rows('table.history')).toEqual([
      ['Baker Main job', 'Jakarta Central (JKT-01)', '2026-01-05', '2026-06-01', 'Hire'],
    ]);
    // An ended job can't be ended again.
    expect(options('#end-job')).toEqual([
      '— Choose —',
      'Store Manager at Jakarta Central (from 2026-06-01)',
      'Baker at Bandung (from 2026-03-01)',
    ]);
  });

  it('says when there is no job history', async () => {
    await setup([bakerJob]);
    expect(el.querySelector('table.history')).toBeNull();
    expect(el.textContent).toContain('No earlier jobs.');
  });

  it('sends nothing without outlet and position', async () => {
    await setup([]);
    submit(0);
    await settle();
    expect(el.textContent).toContain('Choose an outlet.');
    expect(el.textContent).toContain('Choose a position.');
    http.expectNone('/api/v1/admin/users/7/assignments');
  });

  it('shows the backend error, e.g. a start date before the hire date', async () => {
    await setup([]);
    choose('#job-outlet', 'Jakarta Central');
    choose('#job-position', 'Baker');
    type('#job-from', '2025-01-01');
    await settle();
    submit(0);
    http
      .expectOne('/api/v1/admin/users/7/assignments')
      .flush(
        { error: "the start date can't be before the hire date (2026-01-05)" },
        { status: 400, statusText: 'Bad Request' },
      );
    await settle();
    expect(el.textContent).toContain("The start date can't be before the hire date (2026-01-05).");
    expect(saved).toEqual([]);
  });

  it('ends a job after confirming', async () => {
    await setup([bakerJob]);
    const ask = vi.spyOn(window, 'confirm').mockReturnValue(true);
    choose('#end-job', 'Baker at Jakarta Central');
    type('#end-date', '2026-08-01');
    await settle();
    expect(submit(1).defaultPrevented).toBe(true);
    expect(ask).toHaveBeenCalledWith(expect.stringContaining('From 2026-08-01'));

    const req = http.expectOne('/api/v1/admin/users/7/assignments/11/end');
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ valid_to: '2026-08-01' });
    const updated = user([{ ...bakerJob, valid_to: '2026-08-01' }]);
    req.flush(updated);
    await settle();
    expect(saved).toEqual([updated]);
    expect(el.textContent).toContain('Job ended.');
  });

  it('warns that ending a job on its start date removes it, and sends nothing if cancelled', async () => {
    await setup([bakerJob]);
    const ask = vi.spyOn(window, 'confirm').mockReturnValue(false);
    choose('#end-job', 'Baker at Jakarta Central');
    type('#end-date', '2026-01-05');
    await settle();
    submit(1);
    expect(ask).toHaveBeenCalledWith(expect.stringContaining('Remove Baker at Jakarta Central?'));
    http.expectNone('/api/v1/admin/users/7/assignments/11/end');
  });
});
