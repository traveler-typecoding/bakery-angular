import { Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';

import { apiErrorMessage } from '../../../core/api-error';
import { AuthService } from '../../../core/auth/auth.service';
import {
  birthDateValidator,
  Customer,
  CustomerInput,
  MAX_EMAIL_LENGTH,
  MAX_NAME_LENGTH,
  MAX_NOTES_LENGTH,
  normalizePhone,
  OLDEST_BIRTH_DATE,
  phoneValidator,
  today,
} from '../sales.models';
import { SalesService } from '../sales.service';

interface Status {
  ok: boolean;
  text: string;
}

/**
 * /customers/new (create mode, needs customers.create) and /customers/:id.
 * Editing needs customers.update, deleting customers.delete; without them the
 * page is read-only. Loyalty points are shown but not edited here.
 */
@Component({
  selector: 'app-customer-detail',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './customer-detail.html',
  styleUrl: '../sales-page.scss',
})
export class CustomerDetail implements OnInit {
  private readonly sales = inject(SalesService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  /** Route parameter :id, or "new" (route data) in create mode. */
  readonly id = input.required<string>();

  protected readonly isNew = computed(() => this.id() === 'new');
  protected readonly customer = signal<Customer | null>(null);
  protected readonly loadError = signal<string | null>(null);
  protected readonly canUpdate = computed(() => this.auth.can('customers', 'update'));
  protected readonly canDelete = computed(() => this.auth.can('customers', 'delete'));

  protected readonly oldestBirthDate = OLDEST_BIRTH_DATE;
  protected readonly today = today();

  protected readonly form = inject(NonNullableFormBuilder).group({
    name: ['', [Validators.required, Validators.maxLength(MAX_NAME_LENGTH)]],
    phone: ['', phoneValidator],
    email: ['', [Validators.email, Validators.maxLength(MAX_EMAIL_LENGTH)]],
    birth_date: ['', birthDateValidator],
    notes: ['', Validators.maxLength(MAX_NOTES_LENGTH)],
  });
  protected readonly saving = signal(false);
  protected readonly saveStatus = signal<Status | null>(null);

  protected readonly deleting = signal(false);
  protected readonly deleteError = signal<string | null>(null);

  ngOnInit(): void {
    if (this.isNew()) {
      return;
    }
    if (!this.canUpdate()) {
      this.form.disable();
    }
    this.sales.customer(Number(this.id())).subscribe({
      next: (customer) => this.show(customer),
      error: (err: unknown) => this.loadError.set(apiErrorMessage(err)),
    });
  }

  protected save(): void {
    const customer = this.customer();
    if ((!this.isNew() && !customer) || this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const body: CustomerInput = {
      name: v.name.trim(),
      phone: normalizePhone(v.phone),
      email: v.email.trim(),
      birth_date: v.birth_date,
      notes: v.notes.trim(),
    };
    this.saving.set(true);
    this.saveStatus.set(null);
    const failed = (err: unknown) => {
      this.saving.set(false);
      this.saveStatus.set({ ok: false, text: apiErrorMessage(err) });
    };
    if (!customer) {
      this.sales.createCustomer(body).subscribe({
        next: (created) => void this.router.navigate(['/customers', created.id]),
        error: failed,
      });
      return;
    }
    this.sales.updateCustomer(customer.id, body).subscribe({
      next: (updated) => {
        this.saving.set(false);
        this.show(updated);
        this.saveStatus.set({ ok: true, text: 'Customer saved.' });
      },
      error: failed,
    });
  }

  protected remove(): void {
    const customer = this.customer();
    if (!customer || !confirm(`Delete the customer "${customer.name}"? This can't be undone.`)) {
      return;
    }
    this.deleting.set(true);
    this.deleteError.set(null);
    this.sales.deleteCustomer(customer.id).subscribe({
      next: () => void this.router.navigateByUrl('/customers'),
      error: (err: unknown) => {
        this.deleting.set(false);
        this.deleteError.set(apiErrorMessage(err));
      },
    });
  }

  private show(customer: Customer): void {
    this.customer.set(customer);
    this.form.reset({
      name: customer.name,
      phone: customer.phone,
      email: customer.email,
      birth_date: customer.birth_date,
      notes: customer.notes,
    });
  }
}
