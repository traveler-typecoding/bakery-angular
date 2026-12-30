import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';

import { AuthService } from '../../../core/auth/auth.service';
import { Customer } from '../sales.models';
import { CustomerDetail } from './customer-detail';

const budi: Customer = {
  id: 1,
  name: 'Budi Santoso',
  phone: '081234567890',
  email: 'budi@example.com',
  birth_date: '1990-04-01',
  loyalty_points: 120,
  notes: 'Likes rye bread',
  created_at: '2026-01-05T10:00:00Z',
  updated_at: '2026-01-05T10:00:00Z',
};

describe('CustomerDetail', () => {
  let fixture: ComponentFixture<CustomerDetail>;
  let http: HttpTestingController;
  let el: HTMLElement;

  async function setup(permissions: string[], id = '1'): Promise<void> {
    TestBed.configureTestingModule({
      imports: [CustomerDetail],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: AuthService,
          useValue: { can: (r: string, a: string) => permissions.includes(`${r}.${a}`) },
        },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(CustomerDetail);
    fixture.componentRef.setInput('id', id);
    el = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
    if (id !== 'new') {
      http.expectOne('/api/v1/customers/1').flush(budi);
    }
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

  function type(selector: string, value: string): void {
    const input = el.querySelector<HTMLInputElement>(selector)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
  }

  function submit(): void {
    const event = new Event('submit', { cancelable: true });
    el.querySelector('form')!.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
  }

  function button(text: string): HTMLButtonElement | undefined {
    return [...el.querySelectorAll('button')].find((b) => b.textContent?.trim() === text);
  }

  it('is read-only without customers.update and customers.delete; shows points', async () => {
    await setup(['customers.read']);
    expect(el.querySelector('h1')!.textContent).toBe('Budi Santoso');
    expect(el.textContent).toContain('120 points');
    expect(el.textContent).toContain('Customer since 2026-01-05');
    expect(el.querySelector<HTMLInputElement>('#customer-name')!.disabled).toBe(true);
    expect(el.querySelector<HTMLTextAreaElement>('#customer-notes')!.value).toBe('Likes rye bread');
    expect(button('Save customer')).toBeUndefined();
    expect(button('Delete customer')).toBeUndefined();
  });

  it('saves changes with the phone normalized and a cleared field', async () => {
    await setup(['customers.read', 'customers.update']);
    type('#customer-phone', ' +62 812-3456-7890 ');
    type('#customer-email', '');
    await settle();
    submit();

    const req = http.expectOne('/api/v1/customers/1');
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({
      name: 'Budi Santoso',
      phone: '+6281234567890',
      email: '',
      birth_date: '1990-04-01',
      notes: 'Likes rye bread',
    });
    req.flush({ ...budi, phone: '+6281234567890', email: '' });
    await settle();
    expect(el.textContent).toContain('Customer saved.');
    expect(el.querySelector<HTMLInputElement>('#customer-phone')!.value).toBe('+6281234567890');
  });

  it('shows the API error, e.g. a phone used by another customer', async () => {
    await setup(['customers.read', 'customers.update']);
    type('#customer-phone', '0811111111');
    await settle();
    submit();
    http
      .expectOne('/api/v1/customers/1')
      .flush(
        { error: 'another customer already has phone 0811111111', request_id: 'r1' },
        { status: 409, statusText: 'Conflict' },
      );
    await settle();
    expect(el.textContent).toContain('Another customer already has phone 0811111111.');
  });

  it("doesn't send an invalid phone or a future birth date", async () => {
    await setup(['customers.read', 'customers.update']);
    type('#customer-phone', '12-34');
    type('#customer-birth-date', '9999-01-01');
    await settle();
    submit();
    await settle();
    http.expectNone('/api/v1/customers/1');
    expect(el.textContent).toContain('6 to 15 digits, optionally starting with +.');
    expect(el.textContent).toContain('A date from 1900 to today.');
  });

  it('creates a customer in create mode and opens its page', async () => {
    await setup(['customers.read', 'customers.create'], 'new');
    expect(el.querySelector('h1')!.textContent).toBe('New customer');
    expect(button('Delete customer')).toBeUndefined();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

    type('#customer-name', ' Siti ');
    await settle();
    submit();
    const req = http.expectOne('/api/v1/customers');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      name: 'Siti',
      phone: '',
      email: '',
      birth_date: '',
      notes: '',
    });
    req.flush({ ...budi, id: 7, name: 'Siti' });
    expect(navigate).toHaveBeenCalledWith(['/customers', 7]);
  });

  it("doesn't create a customer without a name", async () => {
    await setup(['customers.read', 'customers.create'], 'new');
    submit();
    await settle();
    http.expectNone('/api/v1/customers');
    expect(el.textContent).toContain('Name is required');
  });

  it('goes back to the list after deleting', async () => {
    await setup(['customers.read', 'customers.delete']);
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    button('Delete customer')!.click();
    const req = http.expectOne('/api/v1/customers/1');
    expect(req.request.method).toBe('DELETE');
    req.flush(null, { status: 204, statusText: 'No Content' });
    expect(navigate).toHaveBeenCalledWith('/customers');
  });

  it('shows why a customer with sales cannot be deleted', async () => {
    await setup(['customers.read', 'customers.delete']);
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    button('Delete customer')!.click();
    http
      .expectOne('/api/v1/customers/1')
      .flush(
        { error: "the customer has sales, so it can't be deleted", request_id: 'r1' },
        { status: 409, statusText: 'Conflict' },
      );
    await settle();
    expect(el.textContent).toContain("The customer has sales, so it can't be deleted.");
  });
});
