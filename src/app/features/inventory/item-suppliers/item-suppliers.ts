import { Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { apiErrorMessage } from '../../../core/api-error';
import { AuthService } from '../../../core/auth/auth.service';
import {
  ItemOptions,
  MAX_LINK_NOTE_LENGTH,
  MAX_SUPPLIER_SKU_LENGTH,
  SupplierLink,
} from '../inventory.models';
import { InventoryService } from '../inventory.service';

interface Status {
  ok: boolean;
  text: string;
}

/**
 * "Suppliers" card on the item page: which suppliers the item can be bought
 * from. Adding, changing and removing need items.update (the parent passes
 * canEdit). Only active suppliers can be added; a linked supplier that was
 * made inactive later stays on the list.
 */
@Component({
  selector: 'app-item-suppliers',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './item-suppliers.html',
  styleUrl: '../inventory-page.scss',
})
export class ItemSuppliers implements OnInit {
  private readonly inventory = inject(InventoryService);
  private readonly auth = inject(AuthService);
  private readonly fb = inject(NonNullableFormBuilder);

  readonly itemId = input.required<number>();
  /** Every supplier with is_active, from /items/options. */
  readonly suppliers = input.required<ItemOptions['suppliers']>();
  readonly canEdit = input(false);

  /** Supplier names link to the supplier page only for users who may open it. */
  protected readonly canOpenSuppliers = computed(() => this.auth.can('suppliers', 'read'));

  protected readonly links = signal<SupplierLink[] | null>(null);
  protected readonly loadError = signal<string | null>(null);
  protected readonly busy = signal(false);
  protected readonly addStatus = signal<Status | null>(null);
  protected readonly changeStatus = signal<Status | null>(null);

  protected readonly addForm = this.fb.group({
    supplier_id: this.fb.control<number | null>(null, Validators.required),
    supplier_sku: ['', Validators.maxLength(MAX_SUPPLIER_SKU_LENGTH)],
    note: ['', Validators.maxLength(MAX_LINK_NOTE_LENGTH)],
    is_preferred: [false],
  });
  protected readonly changeForm = this.fb.group({
    link_id: this.fb.control<number | null>(null, Validators.required),
    supplier_sku: ['', Validators.maxLength(MAX_SUPPLIER_SKU_LENGTH)],
    note: ['', Validators.maxLength(MAX_LINK_NOTE_LENGTH)],
    is_preferred: [false],
  });
  private readonly addValue = toSignal(this.addForm.valueChanges, {
    initialValue: this.addForm.value,
  });
  private readonly changeValue = toSignal(this.changeForm.valueChanges, {
    initialValue: this.changeForm.value,
  });

  /** Active suppliers not linked yet. */
  protected readonly choices = computed(() => {
    const linked = new Set((this.links() ?? []).map((l) => l.supplier_id));
    return this.suppliers().filter((s) => s.is_active && !linked.has(s.id));
  });
  protected readonly mainSupplier = computed(() => this.links()?.find((l) => l.is_preferred));
  /** The main supplier that saving would replace, for the hint under "Main supplier". */
  protected readonly addReplaces = computed(() =>
    this.addValue().is_preferred ? this.mainSupplier()?.supplier_name : undefined,
  );
  protected readonly changeReplaces = computed(() => {
    const main = this.mainSupplier();
    const v = this.changeValue();
    return v.is_preferred && main && main.id !== v.link_id ? main.supplier_name : undefined;
  });

  constructor() {
    // Choosing a link fills in its current values.
    this.changeForm.controls.link_id.valueChanges.pipe(takeUntilDestroyed()).subscribe((id) => {
      const link = this.links()?.find((l) => l.id === id);
      this.changeForm.patchValue({
        supplier_sku: link?.supplier_sku ?? '',
        note: link?.note ?? '',
        is_preferred: link?.is_preferred ?? false,
      });
    });
  }

  ngOnInit(): void {
    this.inventory.itemSuppliers(this.itemId()).subscribe({
      next: (links) => this.show(links),
      error: (err: unknown) => this.loadError.set(apiErrorMessage(err)),
    });
  }

  protected add(): void {
    if (this.addForm.invalid) {
      this.addForm.markAllAsTouched();
      return;
    }
    const v = this.addForm.getRawValue();
    this.busy.set(true);
    this.addStatus.set(null);
    this.inventory
      .addItemSupplier(this.itemId(), {
        supplier_id: v.supplier_id!,
        supplier_sku: v.supplier_sku.trim(),
        note: v.note.trim(),
        is_preferred: v.is_preferred,
      })
      .subscribe({
        next: (links) => {
          this.busy.set(false);
          this.show(links);
          this.addStatus.set({ ok: true, text: 'Supplier added.' });
        },
        error: (err: unknown) => {
          this.busy.set(false);
          this.addStatus.set({ ok: false, text: apiErrorMessage(err) });
        },
      });
  }

  protected save(): void {
    if (this.changeForm.invalid) {
      this.changeForm.markAllAsTouched();
      return;
    }
    const v = this.changeForm.getRawValue();
    this.busy.set(true);
    this.changeStatus.set(null);
    this.inventory
      .updateItemSupplier(this.itemId(), v.link_id!, {
        supplier_sku: v.supplier_sku.trim(),
        note: v.note.trim(),
        is_preferred: v.is_preferred,
      })
      .subscribe({
        next: (links) => {
          this.busy.set(false);
          this.show(links);
          this.changeStatus.set({ ok: true, text: 'Supplier saved.' });
        },
        error: (err: unknown) => {
          this.busy.set(false);
          this.changeStatus.set({ ok: false, text: apiErrorMessage(err) });
        },
      });
  }

  protected remove(): void {
    const id = this.changeForm.controls.link_id.value;
    const link = this.links()?.find((l) => l.id === id);
    if (!link || !confirm(`Remove ${link.supplier_name} from this item's suppliers?`)) {
      return;
    }
    this.busy.set(true);
    this.changeStatus.set(null);
    this.inventory.removeItemSupplier(this.itemId(), link.id).subscribe({
      next: () => {
        this.busy.set(false);
        this.show((this.links() ?? []).filter((l) => l.id !== link.id));
        this.changeStatus.set({ ok: true, text: `${link.supplier_name} removed.` });
      },
      error: (err: unknown) => {
        this.busy.set(false);
        this.changeStatus.set({ ok: false, text: apiErrorMessage(err) });
      },
    });
  }

  private show(links: SupplierLink[]): void {
    this.links.set(links);
    // The first supplier of an item becomes its main supplier by default.
    this.addForm.reset({ is_preferred: links.length === 0 });
    this.changeForm.reset();
  }
}
