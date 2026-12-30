import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { apiErrorMessage } from '../../../core/api-error';
import { AuthService } from '../../../core/auth/auth.service';
import {
  byName,
  CODE_PATTERN,
  MAX_ADDRESS_LENGTH,
  MAX_EMAIL_LENGTH,
  MAX_NAME_LENGTH,
  MAX_NOTES_LENGTH,
  PHONE_PATTERN,
  suggestCode,
  Supplier,
} from '../inventory.models';
import { InventoryService } from '../inventory.service';

interface Status {
  ok: boolean;
  text: string;
}

/** /suppliers: every supplier, and a form to add one (with suppliers.create). */
@Component({
  selector: 'app-supplier-list',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './supplier-list.html',
  styleUrl: '../inventory-page.scss',
})
export class SupplierList implements OnInit {
  private readonly inventory = inject(InventoryService);
  private readonly auth = inject(AuthService);

  protected readonly suppliers = signal<Supplier[] | null>(null);
  protected readonly loadError = signal<string | null>(null);
  protected readonly canCreate = computed(() => this.auth.can('suppliers', 'create'));

  protected readonly form = inject(NonNullableFormBuilder).group({
    name: ['', [Validators.required, Validators.maxLength(MAX_NAME_LENGTH)]],
    code: ['', [Validators.required, Validators.pattern(CODE_PATTERN)]],
    phone: ['', Validators.pattern(PHONE_PATTERN)],
    email: ['', [Validators.email, Validators.maxLength(MAX_EMAIL_LENGTH)]],
    address: ['', Validators.maxLength(MAX_ADDRESS_LENGTH)],
    contact_name: ['', Validators.maxLength(MAX_NAME_LENGTH)],
    contact_phone: ['', Validators.pattern(PHONE_PATTERN)],
    notes: ['', Validators.maxLength(MAX_NOTES_LENGTH)],
  });
  protected readonly creating = signal(false);
  protected readonly createStatus = signal<Status | null>(null);

  // Keep suggesting the code from the name until the user edits the code.
  private codeEdited = false;

  ngOnInit(): void {
    this.inventory.suppliers().subscribe({
      next: (list) => this.suppliers.set(list),
      error: (err: unknown) => this.loadError.set(apiErrorMessage(err)),
    });
  }

  protected nameChanged(): void {
    if (!this.codeEdited) {
      this.form.controls.code.setValue(suggestCode(this.form.controls.name.value));
    }
  }

  protected codeChanged(): void {
    this.codeEdited = this.form.controls.code.value !== '';
  }

  protected create(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    this.creating.set(true);
    this.createStatus.set(null);
    this.inventory
      .createSupplier({
        code: v.code.trim().toUpperCase(),
        name: v.name.trim(),
        phone: v.phone.trim(),
        email: v.email.trim(),
        address: v.address.trim(),
        contact_name: v.contact_name.trim(),
        contact_phone: v.contact_phone.trim(),
        notes: v.notes.trim(),
      })
      .subscribe({
        next: (supplier) => {
          this.creating.set(false);
          this.suppliers.update((list) => [...(list ?? []), supplier].sort(byName));
          this.form.reset();
          this.codeEdited = false;
          this.createStatus.set({ ok: true, text: `Supplier ${supplier.name} added.` });
        },
        error: (err: unknown) => {
          this.creating.set(false);
          this.createStatus.set({ ok: false, text: apiErrorMessage(err) });
        },
      });
  }
}
