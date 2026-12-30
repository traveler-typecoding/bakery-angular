import { Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';

import { apiErrorMessage } from '../../../core/api-error';
import { AuthService } from '../../../core/auth/auth.service';
import {
  CODE_PATTERN,
  MAX_ADDRESS_LENGTH,
  MAX_EMAIL_LENGTH,
  MAX_NAME_LENGTH,
  MAX_NOTES_LENGTH,
  PHONE_PATTERN,
  SuppliedItem,
  Supplier,
} from '../inventory.models';
import { InventoryService } from '../inventory.service';

interface Status {
  ok: boolean;
  text: string;
}

/**
 * /suppliers/:id: a supplier's details and the items it is linked to.
 * Editing needs suppliers.update, deleting suppliers.delete; without them the
 * page is read-only. Links are added on the item page (items.update).
 */
@Component({
  selector: 'app-supplier-detail',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './supplier-detail.html',
  styleUrl: '../inventory-page.scss',
})
export class SupplierDetail implements OnInit {
  private readonly inventory = inject(InventoryService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  /** Route parameter :id. */
  readonly id = input.required<string>();

  protected readonly supplier = signal<Supplier | null>(null);
  protected readonly items = signal<SuppliedItem[] | null>(null);
  protected readonly loadError = signal<string | null>(null);
  protected readonly itemsError = signal<string | null>(null);
  protected readonly canUpdate = computed(() => this.auth.can('suppliers', 'update'));
  protected readonly canDelete = computed(() => this.auth.can('suppliers', 'delete'));
  /** Item names link to the item page only for users who may open it. */
  protected readonly canOpenItems = computed(() => this.auth.can('items', 'read'));

  protected readonly form = inject(NonNullableFormBuilder).group({
    name: ['', [Validators.required, Validators.maxLength(MAX_NAME_LENGTH)]],
    code: ['', [Validators.required, Validators.pattern(CODE_PATTERN)]],
    phone: ['', Validators.pattern(PHONE_PATTERN)],
    email: ['', [Validators.email, Validators.maxLength(MAX_EMAIL_LENGTH)]],
    address: ['', Validators.maxLength(MAX_ADDRESS_LENGTH)],
    contact_name: ['', Validators.maxLength(MAX_NAME_LENGTH)],
    contact_phone: ['', Validators.pattern(PHONE_PATTERN)],
    notes: ['', Validators.maxLength(MAX_NOTES_LENGTH)],
    is_active: [true],
  });
  protected readonly saving = signal(false);
  protected readonly saveStatus = signal<Status | null>(null);

  protected readonly deleting = signal(false);
  protected readonly deleteError = signal<string | null>(null);

  ngOnInit(): void {
    if (!this.canUpdate()) {
      this.form.disable();
    }
    const id = Number(this.id());
    this.inventory.supplier(id).subscribe({
      next: (supplier) => this.show(supplier),
      error: (err: unknown) => this.loadError.set(apiErrorMessage(err)),
    });
    this.inventory.supplierItems(id).subscribe({
      next: (items) => this.items.set(items),
      error: (err: unknown) => this.itemsError.set(apiErrorMessage(err)),
    });
  }

  protected save(): void {
    const supplier = this.supplier();
    if (!supplier || this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    this.saving.set(true);
    this.saveStatus.set(null);
    this.inventory
      .updateSupplier(supplier.id, {
        code: v.code.trim().toUpperCase(),
        name: v.name.trim(),
        phone: v.phone.trim(),
        email: v.email.trim(),
        address: v.address.trim(),
        contact_name: v.contact_name.trim(),
        contact_phone: v.contact_phone.trim(),
        notes: v.notes.trim(),
        is_active: v.is_active,
      })
      .subscribe({
        next: (updated) => {
          this.saving.set(false);
          this.show(updated);
          this.saveStatus.set({ ok: true, text: 'Supplier saved.' });
        },
        error: (err: unknown) => {
          this.saving.set(false);
          this.saveStatus.set({ ok: false, text: apiErrorMessage(err) });
        },
      });
  }

  protected remove(): void {
    const supplier = this.supplier();
    if (!supplier || !confirm(`Delete the supplier "${supplier.name}"? This can't be undone.`)) {
      return;
    }
    this.deleting.set(true);
    this.deleteError.set(null);
    this.inventory.deleteSupplier(supplier.id).subscribe({
      next: () => void this.router.navigateByUrl('/suppliers'),
      error: (err: unknown) => {
        this.deleting.set(false);
        this.deleteError.set(apiErrorMessage(err));
      },
    });
  }

  private show(supplier: Supplier): void {
    this.supplier.set(supplier);
    this.form.reset({
      name: supplier.name,
      code: supplier.code,
      phone: supplier.phone,
      email: supplier.email,
      address: supplier.address,
      contact_name: supplier.contact_name,
      contact_phone: supplier.contact_phone,
      notes: supplier.notes,
      is_active: supplier.is_active,
    });
  }
}
