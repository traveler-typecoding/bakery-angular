import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';

import { AuthService } from '../../../core/auth/auth.service';
import { ItemDetail, ItemOptions } from '../inventory.models';
import { ItemDetailPage } from './item-detail';

const options: ItemOptions = {
  units: [
    { id: 1, code: 'g', name: 'Gram', dimension: 'mass', is_active: true },
    { id: 2, code: 'pcs', name: 'Pieces', dimension: 'count', is_active: true },
    { id: 3, code: 'ons', name: 'Ons', dimension: 'mass', is_active: false },
  ],
  categories: [
    { id: 1, code: 'BRD', name: 'Bread', is_active: true },
    { id: 2, code: 'OLD', name: 'Old Stuff', is_active: false },
  ],
  suppliers: [{ id: 1, code: 'TPG', name: 'PT Tepung', is_active: true }],
};

const bread: ItemDetail = {
  id: 5,
  sku: 'BRD-001',
  name: 'White Bread',
  item_type: 'finished_good',
  category_id: 2,
  category_name: 'Old Stuff',
  base_unit_id: 2,
  base_unit_code: 'pcs',
  base_unit_name: 'Pieces',
  is_sellable: true,
  selling_price: '15000.00',
  tax_rate_code: 'VAT',
  shelf_life_days: 3,
  reorder_level: null,
  is_active: true,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
  in_use: false,
};

describe('ItemDetailPage', () => {
  let fixture: ComponentFixture<ItemDetailPage>;
  let http: HttpTestingController;
  let el: HTMLElement;

  async function setup(permissions: string[], id: string, item?: ItemDetail): Promise<void> {
    TestBed.configureTestingModule({
      imports: [ItemDetailPage],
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
    fixture = TestBed.createComponent(ItemDetailPage);
    fixture.componentRef.setInput('id', id);
    el = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
    http.expectOne('/api/v1/items/options').flush(options);
    if (item) {
      http.expectOne(`/api/v1/items/${id}`).flush(item);
      await settle();
      // The Suppliers card loads its own list (tested in item-suppliers.spec).
      http.expectOne(`/api/v1/items/${id}/suppliers`).flush({ suppliers: [] });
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

  function field<T extends HTMLElement = HTMLInputElement>(selector: string): T {
    return el.querySelector<T>(selector)!;
  }

  function set(selector: string, value: string): void {
    const input = field<HTMLInputElement | HTMLSelectElement>(selector);
    input.value = value;
    input.dispatchEvent(new Event(input instanceof HTMLSelectElement ? 'change' : 'input'));
  }

  /** Option texts of a select, e.g. for the unit choices. */
  function optionTexts(selector: string): string[] {
    return [...field<HTMLSelectElement>(selector).options].map((o) => o.textContent!.trim());
  }

  function submit(): Event {
    const event = new Event('submit', { cancelable: true });
    field<HTMLFormElement>('form').dispatchEvent(event);
    return event;
  }

  describe('create mode (/items/new)', () => {
    it('offers only active units and categories', async () => {
      await setup(['items.read', 'items.create'], 'new');
      expect(el.querySelector('h1')!.textContent).toBe('New item');
      expect(optionTexts('#item-unit')).toEqual(['Choose a unit', 'Gram (g)', 'Pieces (pcs)']);
      expect(optionTexts('#item-category')).toEqual(['— None —', 'Bread (BRD)']);
      expect(el.textContent).not.toContain('Suppliers');
      expect(el.textContent).not.toContain('Delete item');
    });

    it('needs a price for a sellable item, then creates it and opens it', async () => {
      await setup(['items.read', 'items.create'], 'new');
      const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
      set('#item-name', ' Rye Bread ');
      set('#item-sku', 'brd-002');
      set('#item-type', 'finished_good');
      set('#item-unit', field<HTMLSelectElement>('#item-unit').options[2].value);
      set('#item-category', field<HTMLSelectElement>('#item-category').options[1].value);
      set('#item-shelf-life', '2');
      field('input[formControlName="is_sellable"]').click();
      await settle();

      expect(submit().defaultPrevented).toBe(true);
      await settle();
      http.expectNone('/api/v1/items');
      expect(el.textContent).toContain('A sellable item needs a price');

      set('#item-price', '18000');
      await settle();
      submit();
      const req = http.expectOne('/api/v1/items');
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual({
        sku: 'BRD-002',
        name: 'Rye Bread',
        item_type: 'finished_good',
        category_id: 1,
        base_unit_id: 2,
        is_sellable: true,
        selling_price: '18000',
        tax_rate_code: '',
        shelf_life_days: 2,
        reorder_level: null,
      });
      req.flush({ ...bread, id: 6 });
      expect(navigate).toHaveBeenCalledWith(['/items', 6]);
    });
  });

  describe('edit mode (/items/:id)', () => {
    it('keeps an inactive category the item already has, and the tax code', async () => {
      await setup(['items.read', 'items.update'], '5', bread);
      expect(optionTexts('#item-category')).toEqual([
        '— None —',
        'Bread (BRD)',
        'Old Stuff (OLD) (inactive)',
      ]);
      expect(el.textContent).toContain('No suppliers yet.');
      expect(field<HTMLSelectElement>('#item-category').selectedOptions[0].textContent).toContain(
        'Old Stuff',
      );
      expect(field('#item-price').value).toBe('15000');

      // Unticking "Sold to customers" hides the price and sends null.
      field('input[formControlName="is_sellable"]').click();
      await settle();
      expect(el.querySelector('#item-price')).toBeNull();
      submit();
      const req = http.expectOne('/api/v1/items/5');
      expect(req.request.method).toBe('PUT');
      expect(req.request.body).toEqual({
        sku: 'BRD-001',
        name: 'White Bread',
        item_type: 'finished_good',
        category_id: 2,
        base_unit_id: 2,
        is_sellable: false,
        selling_price: null,
        tax_rate_code: 'VAT',
        shelf_life_days: 3,
        reorder_level: null,
        is_active: true,
      });
      req.flush({ ...bread, is_sellable: false, selling_price: null });
      await settle();
      expect(el.textContent).toContain('Item saved.');
    });

    it('locks the base unit and delete once the item is in use', async () => {
      await setup(['items.read', 'items.update', 'items.delete'], '5', { ...bread, in_use: true });
      expect(field<HTMLSelectElement>('#item-unit').disabled).toBe(true);
      expect(field('#item-name').disabled).toBe(false);
      expect(el.textContent).toContain("so its base unit can't change");
      const del = [...el.querySelectorAll('button')].find(
        (b) => b.textContent?.trim() === 'Delete item',
      )!;
      expect(del.disabled).toBe(true);
    });

    it('is read-only without items.update', async () => {
      await setup(['items.read'], '5', bread);
      expect(field('#item-name').disabled).toBe(true);
      expect(field<HTMLSelectElement>('#item-unit').disabled).toBe(true);
      expect(el.textContent).not.toContain('Save item');
      expect(el.textContent).not.toContain('Delete item');
    });

    it('deletes an unused item and goes back to the list', async () => {
      await setup(['items.read', 'items.delete'], '5', bread);
      vi.spyOn(window, 'confirm').mockReturnValue(true);
      const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
      [...el.querySelectorAll('button')]
        .find((b) => b.textContent?.trim() === 'Delete item')!
        .click();
      const req = http.expectOne('/api/v1/items/5');
      expect(req.request.method).toBe('DELETE');
      req.flush(null, { status: 204, statusText: 'No Content' });
      expect(navigate).toHaveBeenCalledWith('/items');
    });
  });
});
