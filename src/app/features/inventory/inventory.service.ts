import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';

import { API_BASE } from '../../core/api';
import {
  Item,
  ItemCategory,
  ItemCategoryUpdate,
  ItemDetail,
  ItemOptions,
  ItemUpdate,
  NewItem,
  NewItemCategory,
  NewSupplier,
  NewSupplierLink,
  NewUnit,
  SuppliedItem,
  Supplier,
  SupplierLink,
  SupplierLinkUpdate,
  SupplierUpdate,
  Unit,
  UnitUpdate,
} from './inventory.models';

/**
 * Calls /suppliers, /units, /item-categories and /items. Each call needs its
 * own permission, e.g. units.read; /items/options needs items.read.
 */
@Injectable({ providedIn: 'root' })
export class InventoryService {
  private readonly http = inject(HttpClient);

  suppliers(): Observable<Supplier[]> {
    return this.http
      .get<{ suppliers: Supplier[] }>(`${API_BASE}/suppliers`)
      .pipe(map((r) => r.suppliers));
  }

  supplier(id: number): Observable<Supplier> {
    return this.http.get<Supplier>(`${API_BASE}/suppliers/${id}`);
  }

  createSupplier(supplier: NewSupplier): Observable<Supplier> {
    return this.http.post<Supplier>(`${API_BASE}/suppliers`, supplier);
  }

  updateSupplier(id: number, update: SupplierUpdate): Observable<Supplier> {
    return this.http.put<Supplier>(`${API_BASE}/suppliers/${id}`, update);
  }

  deleteSupplier(id: number): Observable<void> {
    return this.http.delete<void>(`${API_BASE}/suppliers/${id}`);
  }

  units(): Observable<Unit[]> {
    return this.http.get<{ units: Unit[] }>(`${API_BASE}/units`).pipe(map((r) => r.units));
  }

  unit(id: number): Observable<Unit> {
    return this.http.get<Unit>(`${API_BASE}/units/${id}`);
  }

  createUnit(unit: NewUnit): Observable<Unit> {
    return this.http.post<Unit>(`${API_BASE}/units`, unit);
  }

  updateUnit(id: number, update: UnitUpdate): Observable<Unit> {
    return this.http.put<Unit>(`${API_BASE}/units/${id}`, update);
  }

  deleteUnit(id: number): Observable<void> {
    return this.http.delete<void>(`${API_BASE}/units/${id}`);
  }

  categories(): Observable<ItemCategory[]> {
    return this.http
      .get<{ item_categories: ItemCategory[] }>(`${API_BASE}/item-categories`)
      .pipe(map((r) => r.item_categories));
  }

  category(id: number): Observable<ItemCategory> {
    return this.http.get<ItemCategory>(`${API_BASE}/item-categories/${id}`);
  }

  createCategory(category: NewItemCategory): Observable<ItemCategory> {
    return this.http.post<ItemCategory>(`${API_BASE}/item-categories`, category);
  }

  updateCategory(id: number, update: ItemCategoryUpdate): Observable<ItemCategory> {
    return this.http.put<ItemCategory>(`${API_BASE}/item-categories/${id}`, update);
  }

  deleteCategory(id: number): Observable<void> {
    return this.http.delete<void>(`${API_BASE}/item-categories/${id}`);
  }

  items(): Observable<Item[]> {
    return this.http.get<{ items: Item[] }>(`${API_BASE}/items`).pipe(map((r) => r.items));
  }

  item(id: number): Observable<ItemDetail> {
    return this.http.get<ItemDetail>(`${API_BASE}/items/${id}`);
  }

  itemOptions(): Observable<ItemOptions> {
    return this.http.get<ItemOptions>(`${API_BASE}/items/options`);
  }

  createItem(item: NewItem): Observable<ItemDetail> {
    return this.http.post<ItemDetail>(`${API_BASE}/items`, item);
  }

  updateItem(id: number, update: ItemUpdate): Observable<ItemDetail> {
    return this.http.put<ItemDetail>(`${API_BASE}/items/${id}`, update);
  }

  deleteItem(id: number): Observable<void> {
    return this.http.delete<void>(`${API_BASE}/items/${id}`);
  }

  /** The suppliers an item can be bought from (items.read). */
  itemSuppliers(itemId: number): Observable<SupplierLink[]> {
    return this.http
      .get<{ suppliers: SupplierLink[] }>(`${API_BASE}/items/${itemId}/suppliers`)
      .pipe(map((r) => r.suppliers));
  }

  /** Links a supplier (items.update); answers with the item's new supplier list. */
  addItemSupplier(itemId: number, link: NewSupplierLink): Observable<SupplierLink[]> {
    return this.http
      .post<{ suppliers: SupplierLink[] }>(`${API_BASE}/items/${itemId}/suppliers`, link)
      .pipe(map((r) => r.suppliers));
  }

  updateItemSupplier(
    itemId: number,
    linkId: number,
    update: SupplierLinkUpdate,
  ): Observable<SupplierLink[]> {
    return this.http
      .put<{ suppliers: SupplierLink[] }>(`${API_BASE}/items/${itemId}/suppliers/${linkId}`, update)
      .pipe(map((r) => r.suppliers));
  }

  removeItemSupplier(itemId: number, linkId: number): Observable<void> {
    return this.http.delete<void>(`${API_BASE}/items/${itemId}/suppliers/${linkId}`);
  }

  /** The items a supplier is linked to (suppliers.read). */
  supplierItems(supplierId: number): Observable<SuppliedItem[]> {
    return this.http
      .get<{ items: SuppliedItem[] }>(`${API_BASE}/suppliers/${supplierId}/items`)
      .pipe(map((r) => r.items));
  }
}
