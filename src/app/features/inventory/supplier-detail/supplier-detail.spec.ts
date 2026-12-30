import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';

import { AuthService } from '../../../core/auth/auth.service';
import { SuppliedItem, Supplier } from '../inventory.models';
import { SupplierDetail } from './supplier-detail';

const tepung: Supplier = {
  id: 1,
  code: 'TPG',
  name: 'PT Tepung',
  phone: '021-555',
  email: 'sales@tepung.id',
  address: 'Jl. Gandum 1',
  contact_name: 'Budi',
  contact_phone: '0812-555',
  notes: 'Delivers Mon and Thu',
  is_active: true,
};

describe('SupplierDetail', () => {
  let fixture: ComponentFixture<SupplierDetail>;
  let http: HttpTestingController;
  let el: HTMLElement;

  async function setup(permissions: string[], items: SuppliedItem[] = []): Promise<void> {
    TestBed.configureTestingModule({
      imports: [SupplierDetail],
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
    fixture = TestBed.createComponent(SupplierDetail);
    fixture.componentRef.setInput('id', '1');
    el = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
    http.expectOne('/api/v1/suppliers/1').flush(tepung);
    http.expectOne('/api/v1/suppliers/1/items').flush({ items });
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

  function button(text: string): HTMLButtonElement | undefined {
    return [...el.querySelectorAll('button')].find((b) => b.textContent?.trim() === text);
  }

  it('is read-only without suppliers.update and suppliers.delete', async () => {
    await setup(['suppliers.read']);
    expect(el.querySelector<HTMLInputElement>('#supplier-name')!.disabled).toBe(true);
    expect(button('Save supplier')).toBeUndefined();
    expect(button('Delete supplier')).toBeUndefined();
  });

  it('saves changes, including deactivating and clearing a field', async () => {
    await setup(['suppliers.read', 'suppliers.update']);
    const phone = el.querySelector<HTMLInputElement>('#supplier-phone')!;
    phone.value = '';
    phone.dispatchEvent(new Event('input'));
    el.querySelector<HTMLInputElement>('input[type="checkbox"]')!.click();
    await settle();

    const event = new Event('submit', { cancelable: true });
    el.querySelector('form')!.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);

    const req = http.expectOne('/api/v1/suppliers/1');
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({
      code: 'TPG',
      name: 'PT Tepung',
      phone: '',
      email: 'sales@tepung.id',
      address: 'Jl. Gandum 1',
      contact_name: 'Budi',
      contact_phone: '0812-555',
      notes: 'Delivers Mon and Thu',
      is_active: false,
    });
    req.flush({ ...tepung, phone: '', is_active: false });
    await settle();
    expect(el.textContent).toContain('Supplier saved.');
    expect(el.textContent).toContain('Inactive');
  });

  it('shows PIC and notes, and lists linked items (links only with items.read)', async () => {
    const flour: SuppliedItem = {
      link_id: 7,
      item_id: 3,
      sku: 'FLR-001',
      name: 'Wheat Flour',
      item_is_active: true,
      supplier_sku: 'TPG-9',
      is_preferred: true,
    };
    await setup(['suppliers.read', 'items.read'], [flour]);
    expect(el.querySelector<HTMLInputElement>('#supplier-contact-name')!.value).toBe('Budi');
    expect(el.querySelector<HTMLTextAreaElement>('#supplier-notes')!.value).toBe(
      'Delivers Mon and Thu',
    );
    const link = [...el.querySelectorAll('a')].find((a) => a.textContent === 'Wheat Flour')!;
    expect(link.getAttribute('href')).toBe('/items/3');
    expect(el.textContent).toContain('TPG-9');
    expect(el.textContent).toContain('Main supplier');
  });

  it('says when no item is linked yet', async () => {
    await setup(['suppliers.read']);
    expect(el.textContent).toContain('Not linked to any item yet.');
  });

  it('goes back to the list after deleting', async () => {
    await setup(['suppliers.read', 'suppliers.delete']);
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    button('Delete supplier')!.click();
    const req = http.expectOne('/api/v1/suppliers/1');
    expect(req.request.method).toBe('DELETE');
    req.flush(null, { status: 204, statusText: 'No Content' });
    expect(navigate).toHaveBeenCalledWith('/suppliers');
  });
});
