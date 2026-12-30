import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { AuthService } from '../../../core/auth/auth.service';
import { ItemCategory } from '../inventory.models';
import { CategoryDetail } from './category-detail';

const bread: ItemCategory = { id: 1, code: 'BRD', name: 'Bread', is_active: true, item_count: 4 };

describe('CategoryDetail', () => {
  let fixture: ComponentFixture<CategoryDetail>;
  let http: HttpTestingController;
  let el: HTMLElement;

  async function setup(permissions: string[]): Promise<void> {
    TestBed.configureTestingModule({
      imports: [CategoryDetail],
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
    fixture = TestBed.createComponent(CategoryDetail);
    fixture.componentRef.setInput('id', '1');
    el = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
    http.expectOne('/api/v1/item-categories/1').flush(bread);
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

  it('is read-only without item_categories.update', async () => {
    await setup(['item_categories.read']);
    expect(el.querySelector<HTMLInputElement>('#category-name')!.disabled).toBe(true);
    expect(el.textContent).toContain('4 items');
    expect(button('Save category')).toBeUndefined();
    expect(button('Delete category')).toBeUndefined();
  });

  it('deactivates a category', async () => {
    await setup(['item_categories.read', 'item_categories.update']);
    el.querySelector<HTMLInputElement>('input[type="checkbox"]')!.click();
    await settle();
    el.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    const req = http.expectOne('/api/v1/item-categories/1');
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ code: 'BRD', name: 'Bread', is_active: false });
    req.flush({ ...bread, is_active: false });
    await settle();
    expect(el.textContent).toContain('Category saved.');
    expect(el.textContent).toContain('Inactive');
  });

  it('shows why a category in use can’t be deleted', async () => {
    await setup(['item_categories.read', 'item_categories.delete']);
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    button('Delete category')!.click();
    http
      .expectOne('/api/v1/item-categories/1')
      .flush(
        { error: 'the category is used by items; make it inactive instead' },
        { status: 409, statusText: 'Conflict' },
      );
    await settle();
    expect(el.textContent).toContain('The category is used by items; make it inactive instead.');
  });
});
