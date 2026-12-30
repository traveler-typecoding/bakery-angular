import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { AuthService } from '../../../core/auth/auth.service';
import { ItemCategory } from '../inventory.models';
import { CategoryList } from './category-list';

const bread: ItemCategory = { id: 1, code: 'BRD', name: 'Bread', is_active: true, item_count: 4 };

describe('CategoryList', () => {
  let fixture: ComponentFixture<CategoryList>;
  let http: HttpTestingController;
  let el: HTMLElement;

  async function setup(permissions: string[]): Promise<void> {
    TestBed.configureTestingModule({
      imports: [CategoryList],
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
    fixture = TestBed.createComponent(CategoryList);
    el = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
    http.expectOne('/api/v1/item-categories').flush({ item_categories: [bread] });
    await settle();
  }

  afterEach(() => http.verify());

  async function settle(): Promise<void> {
    fixture.detectChanges();
    await fixture.whenStable();
  }

  it('lists categories with their item count; no form without item_categories.create', async () => {
    await setup(['item_categories.read']);
    const link = el.querySelector<HTMLAnchorElement>('tbody a')!;
    expect(link.textContent).toBe('Bread');
    expect(link.getAttribute('href')).toBe('/item-categories/1');
    expect(el.querySelector('tbody td.number')!.textContent).toBe('4');
    expect(el.querySelector('form')).toBeNull();
  });

  it('shows the code and suggests one from the name until the code is edited', async () => {
    await setup(['item_categories.read', 'item_categories.create']);
    expect(el.querySelector('tbody code')!.textContent).toBe('BRD');
    const name = el.querySelector<HTMLInputElement>('#category-name')!;
    const code = el.querySelector<HTMLInputElement>('#category-code')!;
    name.value = 'Sweet Bread';
    name.dispatchEvent(new Event('input'));
    await settle();
    expect(code.value).toBe('SWEET-BREAD');
    code.value = 'swb';
    code.dispatchEvent(new Event('input'));
    name.value = 'Sweet Breads';
    name.dispatchEvent(new Event('input'));
    await settle();
    expect(code.value).toBe('swb');

    el.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    const req = http.expectOne('/api/v1/item-categories');
    expect(req.request.body).toEqual({ code: 'SWB', name: 'Sweet Breads' });
    req.flush({ id: 2, code: 'SWB', name: 'Sweet Breads', is_active: true, item_count: 0 });
    await settle();
    expect(el.textContent).toContain('Category Sweet Breads added.');
  });

  it('shows the backend error for a taken name', async () => {
    await setup(['item_categories.read', 'item_categories.create']);
    const name = el.querySelector<HTMLInputElement>('#category-name')!;
    name.value = 'Bread';
    name.dispatchEvent(new Event('input'));
    await settle();
    el.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    const req = http.expectOne('/api/v1/item-categories');
    expect(req.request.body).toEqual({ code: 'BREAD', name: 'Bread' });
    req.flush(
      { error: 'a category named "Bread" already exists', request_id: 'x' },
      { status: 409, statusText: 'Conflict' },
    );
    await settle();
    expect(el.textContent).toContain('A category named "Bread" already exists.');
  });
});
