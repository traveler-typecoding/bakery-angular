import { Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';

import { apiErrorMessage } from '../../../core/api-error';
import { AuthService } from '../../../core/auth/auth.service';
import {
  ItemDetail,
  ItemOptions,
  ItemType,
  itemTypeLabel,
  ITEM_TYPES,
  MAX_NAME_LENGTH,
  MAX_SHELF_LIFE_DAYS,
  MIN_SHELF_LIFE_DAYS,
  NewItem,
  plainNumber,
  PRICE_PATTERN,
  REORDER_LEVEL_PATTERN,
  SKU_PATTERN,
  WHOLE_NUMBER_PATTERN,
} from '../inventory.models';
import { InventoryService } from '../inventory.service';
import { ItemSuppliers } from '../item-suppliers/item-suppliers';

interface Status {
  ok: boolean;
  text: string;
}

/**
 * /items/new (create mode, needs items.create) and /items/:id.
 * In edit mode the Suppliers card (item-suppliers) lists where the item can
 * be bought from. Editing needs
 * items.update, deleting items.delete; without them the page is read-only.
 *
 * Unit and category choices come from /items/options (items.read), so item
 * editors don't need units.read or item_categories.read. Only active ones
 * are offered, plus the item's own if it was made inactive later. The base
 * unit is fixed once the item has stock, recipes or sales.
 */
@Component({
  selector: 'app-item-detail',
  imports: [ReactiveFormsModule, RouterLink, ItemSuppliers],
  templateUrl: './item-detail.html',
  styleUrl: '../inventory-page.scss',
})
export class ItemDetailPage implements OnInit {
  private readonly inventory = inject(InventoryService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly fb = inject(NonNullableFormBuilder);

  /** Route parameter :id, or "new" (route data) in create mode. */
  readonly id = input.required<string>();

  protected readonly itemTypes = ITEM_TYPES;
  protected readonly itemTypeLabel = itemTypeLabel;
  protected readonly isNew = computed(() => this.id() === 'new');

  protected readonly item = signal<ItemDetail | null>(null);
  protected readonly options = signal<ItemOptions | null>(null);
  protected readonly loadError = signal<string | null>(null);
  protected readonly canUpdate = computed(() => this.auth.can('items', 'update'));
  protected readonly canDelete = computed(() => this.auth.can('items', 'delete'));

  protected readonly form = this.fb.group({
    name: ['', [Validators.required, Validators.maxLength(MAX_NAME_LENGTH)]],
    sku: ['', [Validators.required, Validators.pattern(SKU_PATTERN)]],
    item_type: ['raw_material' as ItemType, Validators.required],
    category_id: this.fb.control<number | null>(null),
    base_unit_id: this.fb.control<number | null>(null, Validators.required),
    is_sellable: [false],
    selling_price: ['', Validators.pattern(PRICE_PATTERN)],
    shelf_life_days: [
      '',
      [
        Validators.pattern(WHOLE_NUMBER_PATTERN),
        Validators.min(MIN_SHELF_LIFE_DAYS),
        Validators.max(MAX_SHELF_LIFE_DAYS),
      ],
    ],
    reorder_level: ['', Validators.pattern(REORDER_LEVEL_PATTERN)],
    is_active: [true],
  });
  protected readonly sellable = toSignal(this.form.controls.is_sellable.valueChanges, {
    initialValue: false,
  });
  private readonly value = toSignal(this.form.valueChanges, { initialValue: this.form.value });

  /** Active units, plus the item's current one even if inactive. */
  protected readonly unitChoices = computed(() => {
    const current = this.item()?.base_unit_id;
    return (this.options()?.units ?? []).filter((u) => u.is_active || u.id === current);
  });
  protected readonly categoryChoices = computed(() => {
    const current = this.item()?.category_id;
    return (this.options()?.categories ?? []).filter((c) => c.is_active || c.id === current);
  });
  /** Code of the chosen base unit, e.g. "kg", for the reorder level label. */
  protected readonly unitCode = computed(() => {
    this.value(); // re-run on every change; base_unit_id may be disabled
    const id = this.form.controls.base_unit_id.value;
    return this.options()?.units.find((u) => u.id === id)?.code ?? '';
  });

  protected readonly saving = signal(false);
  protected readonly saveStatus = signal<Status | null>(null);
  protected readonly deleting = signal(false);
  protected readonly deleteError = signal<string | null>(null);

  constructor() {
    // A sellable item needs a price; the field is hidden otherwise.
    this.form.controls.is_sellable.valueChanges.pipe(takeUntilDestroyed()).subscribe((on) => {
      const price = this.form.controls.selling_price;
      if (on) {
        price.addValidators(Validators.required);
      } else {
        price.removeValidators(Validators.required);
      }
      price.updateValueAndValidity({ emitEvent: false });
    });
  }

  ngOnInit(): void {
    if (!this.isNew() && !this.canUpdate()) {
      this.form.disable();
    }
    this.inventory.itemOptions().subscribe({
      next: (options) => this.options.set(options),
      error: (err: unknown) => this.loadError.set(apiErrorMessage(err)),
    });
    if (!this.isNew()) {
      this.inventory.item(Number(this.id())).subscribe({
        next: (item) => this.show(item),
        error: (err: unknown) => this.loadError.set(apiErrorMessage(err)),
      });
    }
  }

  protected save(): void {
    const item = this.item();
    if ((!this.isNew() && !item) || this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    // getRawValue includes the base unit even when it is locked.
    const v = this.form.getRawValue();
    const body: NewItem = {
      sku: v.sku.trim().toUpperCase(),
      name: v.name.trim(),
      item_type: v.item_type,
      category_id: v.category_id,
      base_unit_id: v.base_unit_id!,
      is_sellable: v.is_sellable,
      selling_price: v.is_sellable ? v.selling_price.trim() : null,
      // Not edited here yet: keep whatever the item has.
      tax_rate_code: item?.tax_rate_code ?? '',
      shelf_life_days: v.shelf_life_days.trim() ? Number(v.shelf_life_days) : null,
      reorder_level: v.reorder_level.trim() || null,
    };
    this.saving.set(true);
    this.saveStatus.set(null);
    const failed = (err: unknown) => {
      this.saving.set(false);
      this.saveStatus.set({ ok: false, text: apiErrorMessage(err) });
    };
    if (!item) {
      this.inventory.createItem(body).subscribe({
        next: (created) => void this.router.navigate(['/items', created.id]),
        error: failed,
      });
      return;
    }
    this.inventory.updateItem(item.id, { ...body, is_active: v.is_active }).subscribe({
      next: (updated) => {
        this.saving.set(false);
        this.show(updated);
        this.saveStatus.set({ ok: true, text: 'Item saved.' });
      },
      error: failed,
    });
  }

  protected remove(): void {
    const item = this.item();
    if (!item || !confirm(`Delete the item "${item.name}"? This can't be undone.`)) {
      return;
    }
    this.deleting.set(true);
    this.deleteError.set(null);
    this.inventory.deleteItem(item.id).subscribe({
      next: () => void this.router.navigateByUrl('/items'),
      error: (err: unknown) => {
        this.deleting.set(false);
        this.deleteError.set(apiErrorMessage(err));
      },
    });
  }

  private show(item: ItemDetail): void {
    this.item.set(item);
    this.form.reset({
      name: item.name,
      sku: item.sku,
      item_type: item.item_type,
      category_id: item.category_id,
      base_unit_id: item.base_unit_id,
      is_sellable: item.is_sellable,
      selling_price: plainNumber(item.selling_price),
      shelf_life_days: item.shelf_life_days === null ? '' : String(item.shelf_life_days),
      reorder_level: plainNumber(item.reorder_level),
      is_active: item.is_active,
    });
    if (this.canUpdate()) {
      const unit = this.form.controls.base_unit_id;
      if (item.in_use) {
        unit.disable();
      } else {
        unit.enable();
      }
    }
  }
}
