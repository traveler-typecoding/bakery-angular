import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { AuthService } from '../../../core/auth/auth.service';
import { ItemOptions, SupplierLink } from '../inventory.models';
import { ItemSuppliers } from './item-suppliers';

const suppliers: ItemOptions['suppliers'] = [
  { id: 1, code: 'TPG', name: 'PT Tepung', is_active: true },
  { id: 2, code: 'GDM', name: 'CV Gandum', is_active: true },
  { id: 3, code: 'LAMA', name: 'UD Lama', is_active: false },
];

const tepung: SupplierLink = {
  id: 7,
  supplier_id: 1,
  supplier_code: 'TPG',
  supplier_name: 'PT Tepung',
  supplier_is_active: true,
  supplier_sku: 'TPG-9',
  is_preferred: true,
  note: '',
  created_at: '2026-01-01T00:00:00Z',
};

const lama: SupplierLink = {
  ...tepung,
  id: 8,
  supplier_id: 3,
  supplier_code: 'LAMA',
  supplier_name: 'UD Lama',
  supplier_is_active: false,
  supplier_sku: '',
  is_preferred: false,
  note: 'old price list',
};

describe('ItemSuppliers', () => {
  let fixture: ComponentFixture<ItemSuppliers>;
  let http: HttpTestingController;
  let el: HTMLElement;

  async function setup(links: SupplierLink[], canEdit: boolean, perms: string[] = []) {
    TestBed.configureTestingModule({
      imports: [ItemSuppliers],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: AuthService,
          useValue: { can: (r: string, a: string) => perms.includes(`${r}.${a}`) },
        },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(ItemSuppliers);
    fixture.componentRef.setInput('itemId', 5);
    fixture.componentRef.setInput('suppliers', suppliers);
    fixture.componentRef.setInput('canEdit', canEdit);
    el = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
    http.expectOne('/api/v1/items/5/suppliers').flush({ suppliers: links });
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
    s.value = [...s.options].find((o) => o.textContent!.trim() === text)!.value;
    s.dispatchEvent(new Event('change'));
  }

  function type(selector: string, value: string): void {
    const input = el.querySelector<HTMLInputElement>(selector)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
  }

  function submit(index: number): Event {
    const event = new Event('submit', { cancelable: true });
    el.querySelectorAll('form')[index].dispatchEvent(event);
    return event;
  }

  it('lists the suppliers with main and inactive badges; read-only without canEdit', async () => {
    await setup([tepung, lama], false, ['suppliers.read']);
    const rows = [...el.querySelectorAll('tbody tr')].map((r) => r.textContent);
    expect(rows[0]).toContain('PT Tepung');
    expect(rows[0]).toContain('TPG-9');
    expect(rows[0]).toContain('TPG');
    expect(el.textContent).toContain("Supplier's item code");
    expect(rows[0]).toContain('Main supplier');
    expect(rows[1]).toContain('Inactive supplier');
    expect(el.querySelector('tbody a')!.getAttribute('href')).toBe('/suppliers/1');
    expect(el.querySelector('form')).toBeNull();
  });

  it('shows names without links for users who can’t open suppliers', async () => {
    await setup([tepung], false);
    expect(el.querySelector('tbody a')).toBeNull();
    expect(el.textContent).toContain('PT Tepung');
  });

  it('offers only active suppliers not linked yet; the first becomes the main supplier', async () => {
    await setup([], true);
    const texts = [...select('#link-supplier').options].map((o) => o.textContent!.trim());
    expect(texts).toEqual(['Choose a supplier', 'PT Tepung (TPG)', 'CV Gandum (GDM)']);
    expect(el.querySelector<HTMLInputElement>('form input[type="checkbox"]')!.checked).toBe(true);
    expect(el.querySelectorAll('form').length).toBe(1); // nothing to change yet

    choose('#link-supplier', 'CV Gandum (GDM)');
    type('#link-sku', ' GDM-1 ');
    await settle();
    expect(submit(0).defaultPrevented).toBe(true);
    const req = http.expectOne('/api/v1/items/5/suppliers');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      supplier_id: 2,
      supplier_sku: 'GDM-1',
      note: '',
      is_preferred: true,
    });
    req.flush({
      suppliers: [
        { ...tepung, id: 9, supplier_id: 2, supplier_code: 'GDM', supplier_name: 'CV Gandum' },
      ],
    });
    await settle();
    expect(el.textContent).toContain('Supplier added.');
    expect([...select('#link-supplier').options].map((o) => o.textContent!.trim())).toEqual([
      'Choose a supplier',
      'PT Tepung (TPG)',
    ]);
  });

  it('says which main supplier a new main supplier replaces', async () => {
    await setup([tepung], true);
    const main = el.querySelector<HTMLInputElement>('form input[type="checkbox"]')!;
    expect(main.checked).toBe(false);
    main.click();
    await settle();
    expect(el.textContent).toContain('(replaces PT Tepung)');
  });

  it('changes a link after filling in its values', async () => {
    await setup([tepung, lama], true);
    choose('#change-link', 'UD Lama');
    await settle();
    expect(el.querySelector<HTMLInputElement>('#change-note')!.value).toBe('old price list');
    type('#change-sku', 'L-1');
    await settle();
    submit(1);
    const req = http.expectOne('/api/v1/items/5/suppliers/8');
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({
      supplier_sku: 'L-1',
      note: 'old price list',
      is_preferred: false,
    });
    req.flush({ suppliers: [tepung, { ...lama, supplier_sku: 'L-1' }] });
    await settle();
    expect(el.textContent).toContain('Supplier saved.');
  });

  it('removes a link after confirming', async () => {
    await setup([tepung, lama], true);
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    choose('#change-link', 'PT Tepung');
    await settle();
    [...el.querySelectorAll('button')]
      .find((b) => b.textContent?.trim() === 'Remove supplier')!
      .click();
    const req = http.expectOne('/api/v1/items/5/suppliers/7');
    expect(req.request.method).toBe('DELETE');
    req.flush(null, { status: 204, statusText: 'No Content' });
    await settle();
    expect(el.textContent).toContain('PT Tepung removed.');
    expect(el.querySelectorAll('tbody tr').length).toBe(1);
  });
});
