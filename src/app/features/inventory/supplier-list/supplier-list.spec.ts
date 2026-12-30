import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { AuthService } from '../../../core/auth/auth.service';
import { Supplier } from '../inventory.models';
import { SupplierList } from './supplier-list';

const tepung: Supplier = {
  id: 1,
  code: 'TPG',
  name: 'PT Tepung',
  phone: '021-555',
  email: '',
  address: '',
  contact_name: 'Budi',
  contact_phone: '',
  notes: '',
  is_active: true,
};

describe('SupplierList', () => {
  let fixture: ComponentFixture<SupplierList>;
  let http: HttpTestingController;
  let el: HTMLElement;

  async function setup(permissions: string[]): Promise<void> {
    TestBed.configureTestingModule({
      imports: [SupplierList],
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
    fixture = TestBed.createComponent(SupplierList);
    el = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
    http.expectOne('/api/v1/suppliers').flush({ suppliers: [tepung] });
    await settle();
  }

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

  it('lists suppliers; the name links to the detail page; no form without suppliers.create', async () => {
    await setup(['suppliers.read']);
    const link = el.querySelector<HTMLAnchorElement>('tbody a')!;
    expect(link.textContent).toBe('PT Tepung');
    expect(link.getAttribute('href')).toBe('/suppliers/1');
    expect(el.textContent).toContain('021-555');
    expect(el.querySelector('tbody code')!.textContent).toBe('TPG');
    expect(el.querySelector('form')).toBeNull();
  });

  it('adds a supplier with trimmed fields', async () => {
    await setup(['suppliers.read', 'suppliers.create']);
    type('#supplier-name', ' CV Gula ');
    await settle();
    expect(el.querySelector<HTMLInputElement>('#supplier-code')!.value).toBe('CV-GULA');
    type('#supplier-code', 'gul');
    type('#supplier-email', 'sales@gula.id');
    await settle();

    const event = new Event('submit', { cancelable: true });
    el.querySelector('form')!.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);

    const req = http.expectOne('/api/v1/suppliers');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      code: 'GUL',
      name: 'CV Gula',
      phone: '',
      email: 'sales@gula.id',
      address: '',
      contact_name: '',
      contact_phone: '',
      notes: '',
    });
    req.flush({ ...tepung, id: 2, code: 'GUL', name: 'CV Gula', email: 'sales@gula.id' });
    await settle();
    expect([...el.querySelectorAll('tbody a')].map((a) => a.textContent)).toEqual([
      'CV Gula',
      'PT Tepung',
    ]);
    expect(el.textContent).toContain('Supplier CV Gula added.');
  });

  it("doesn't send an invalid email", async () => {
    await setup(['suppliers.read', 'suppliers.create']);
    type('#supplier-name', 'CV Gula');
    type('#supplier-email', 'not an email');
    await settle();
    el.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await settle();
    http.expectNone('/api/v1/suppliers');
    expect(el.textContent).toContain('Enter an address like name@example.com.');
  });
});
