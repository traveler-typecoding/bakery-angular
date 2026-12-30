import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { AuthService } from '../../../core/auth/auth.service';
import { Item } from '../inventory.models';
import { ItemList } from './item-list';

const flour: Item = {
  id: 1,
  sku: 'FLR-001',
  name: 'Wheat Flour',
  item_type: 'raw_material',
  category_id: 1,
  category_name: 'Flour',
  base_unit_id: 1,
  base_unit_code: 'g',
  base_unit_name: 'Gram',
  is_sellable: false,
  selling_price: null,
  tax_rate_code: '',
  shelf_life_days: null,
  reorder_level: '5000.0000',
  is_active: true,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
};

const bread: Item = {
  ...flour,
  id: 2,
  sku: 'BRD-001',
  name: 'White Bread',
  item_type: 'finished_good',
  category_id: null,
  category_name: '',
  base_unit_code: 'pcs',
  is_sellable: true,
  selling_price: '15000.00',
};

describe('ItemList', () => {
  let fixture: ComponentFixture<ItemList>;
  let http: HttpTestingController;
  let el: HTMLElement;

  async function setup(permissions: string[]): Promise<void> {
    TestBed.configureTestingModule({
      imports: [ItemList],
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
    fixture = TestBed.createComponent(ItemList);
    el = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
    http.expectOne('/api/v1/items').flush({ items: [flour, bread] });
    await settle();
  }

  afterEach(() => http.verify());

  async function settle(): Promise<void> {
    fixture.detectChanges();
    await fixture.whenStable();
  }

  function names(): (string | null)[] {
    return [...el.querySelectorAll('tbody a')].map((a) => a.textContent);
  }

  it('lists items with type, category, unit and price', async () => {
    await setup(['items.read']);
    expect(names()).toEqual(['Wheat Flour', 'White Bread']);
    expect(el.querySelector('tbody a')!.getAttribute('href')).toBe('/items/1');
    const rows = [...el.querySelectorAll('tbody tr')].map((r) => r.textContent);
    expect(rows[0]).toContain('Raw material');
    expect(rows[0]).toContain('Flour');
    expect(rows[1]).toContain('Finished good');
    expect(rows[1]).toContain('15000.00');
    expect(el.textContent).not.toContain('New item');
  });

  it('filters by name or SKU', async () => {
    await setup(['items.read']);
    const search = el.querySelector<HTMLInputElement>('input[type="search"]')!;
    search.value = 'brd';
    search.dispatchEvent(new Event('input'));
    await settle();
    expect(names()).toEqual(['White Bread']);
    search.value = 'cake';
    search.dispatchEvent(new Event('input'));
    await settle();
    expect(el.textContent).toContain('No item matches.');
  });

  it('links to the new item page with items.create', async () => {
    await setup(['items.read', 'items.create']);
    const link = [...el.querySelectorAll('a')].find((a) => a.textContent === 'New item')!;
    expect(link.getAttribute('href')).toBe('/items/new');
  });
});
