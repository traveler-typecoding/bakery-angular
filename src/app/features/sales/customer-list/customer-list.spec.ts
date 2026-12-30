import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { AuthService } from '../../../core/auth/auth.service';
import { Customer } from '../sales.models';
import { CustomerList, SEARCH_DELAY_MS } from './customer-list';

const budi: Customer = {
  id: 1,
  name: 'Budi Santoso',
  phone: '081234567890',
  email: 'budi@example.com',
  birth_date: '1990-04-01',
  loyalty_points: 120,
  notes: '',
  created_at: '2026-01-05T10:00:00Z',
  updated_at: '2026-01-05T10:00:00Z',
};

describe('CustomerList', () => {
  let fixture: ComponentFixture<CustomerList>;
  let http: HttpTestingController;
  let el: HTMLElement;

  async function setup(permissions: string[], hasMore = false): Promise<void> {
    TestBed.configureTestingModule({
      imports: [CustomerList],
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
    fixture = TestBed.createComponent(CustomerList);
    el = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
    http.expectOne('/api/v1/customers?limit=50').flush({ customers: [budi], has_more: hasMore });
    await settle();
  }

  afterEach(() => {
    http.verify();
    vi.useRealTimers();
  });

  async function settle(): Promise<void> {
    fixture.detectChanges();
    await fixture.whenStable();
  }

  function search(value: string): void {
    const input = el.querySelector<HTMLInputElement>('input[type="search"]')!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
  }

  it('lists customers; the name links to the detail page; no New button without customers.create', async () => {
    await setup(['customers.read']);
    const link = el.querySelector<HTMLAnchorElement>('tbody a')!;
    expect(link.textContent).toBe('Budi Santoso');
    expect(link.getAttribute('href')).toBe('/customers/1');
    expect(el.textContent).toContain('081234567890');
    expect(el.textContent).toContain('budi@example.com');
    expect(el.textContent).toContain('120');
    expect(el.textContent).not.toContain('New customer');
    expect(el.textContent).not.toContain('Showing the first');
  });

  it('links to the create page with customers.create', async () => {
    await setup(['customers.read', 'customers.create']);
    const link = [...el.querySelectorAll('a')].find(
      (a) => a.textContent?.trim() === 'New customer',
    );
    expect(link?.getAttribute('href')).toBe('/customers/new');
  });

  it('says when only the first page is shown', async () => {
    await setup(['customers.read'], true);
    expect(el.textContent).toContain('Showing the first 50 by name.');
  });

  it('searches on the server once typing pauses, trimmed', async () => {
    await setup(['customers.read']);
    vi.useFakeTimers();
    search(' bu');
    search(' bud ');
    vi.advanceTimersByTime(SEARCH_DELAY_MS - 1);
    http.expectNone((r) => r.url === '/api/v1/customers');
    vi.advanceTimersByTime(1);
    http.expectOne('/api/v1/customers?limit=50&q=bud').flush({ customers: [], has_more: false });
    vi.useRealTimers();
    await settle();
    expect(el.textContent).toContain('No customer matches.');

    // The same search after trimming isn't sent again.
    vi.useFakeTimers();
    search('bud');
    vi.advanceTimersByTime(SEARCH_DELAY_MS);
    http.expectNone((r) => r.url === '/api/v1/customers');
  });

  it('shows the error when the search fails', async () => {
    await setup(['customers.read']);
    vi.useFakeTimers();
    search('x');
    vi.advanceTimersByTime(SEARCH_DELAY_MS);
    http
      .expectOne('/api/v1/customers?limit=50&q=x')
      .flush(
        { error: 'search must be at most 100 characters', request_id: 'r1' },
        { status: 400, statusText: 'Bad Request' },
      );
    vi.useRealTimers();
    await settle();
    expect(el.querySelector('[role="alert"]')?.textContent).toContain('at most 100 characters');
  });
});
