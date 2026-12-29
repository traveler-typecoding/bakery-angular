import { Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';

import { apiErrorMessage } from '../../../core/api-error';
import { AuthService } from '../../../core/auth/auth.service';
import { MAX_ADDRESS_LENGTH, MAX_NAME_LENGTH, Outlet, OUTLET_CODE_PATTERN } from '../org.models';
import { OrgService } from '../org.service';

interface Status {
  ok: boolean;
  text: string;
}

/**
 * /outlets/:id: an outlet's details. Editing needs outlets.update, deleting
 * outlets.delete; without them the page is read-only.
 */
@Component({
  selector: 'app-outlet-detail',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './outlet-detail.html',
  styleUrl: './outlet-detail.scss',
})
export class OutletDetail implements OnInit {
  private readonly org = inject(OrgService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  /** Route parameter :id. */
  readonly id = input.required<string>();

  protected readonly outlet = signal<Outlet | null>(null);
  protected readonly loadError = signal<string | null>(null);
  protected readonly canUpdate = computed(() => this.auth.can('outlets', 'update'));
  protected readonly canDelete = computed(() => this.auth.can('outlets', 'delete'));

  protected readonly form = inject(NonNullableFormBuilder).group({
    name: ['', [Validators.required, Validators.maxLength(MAX_NAME_LENGTH)]],
    code: ['', [Validators.required, Validators.pattern(OUTLET_CODE_PATTERN)]],
    address: ['', Validators.maxLength(MAX_ADDRESS_LENGTH)],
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
    this.org.outlet(Number(this.id())).subscribe({
      next: (outlet) => this.show(outlet),
      error: (err: unknown) => this.loadError.set(apiErrorMessage(err)),
    });
  }

  protected save(): void {
    const outlet = this.outlet();
    if (!outlet || this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    this.saving.set(true);
    this.saveStatus.set(null);
    this.org
      .updateOutlet(outlet.id, {
        code: v.code.trim().toUpperCase(),
        name: v.name.trim(),
        address: v.address.trim(),
        is_active: v.is_active,
      })
      .subscribe({
        next: (updated) => {
          this.saving.set(false);
          this.show(updated);
          this.saveStatus.set({ ok: true, text: 'Outlet saved.' });
        },
        error: (err: unknown) => {
          this.saving.set(false);
          this.saveStatus.set({ ok: false, text: apiErrorMessage(err) });
        },
      });
  }

  protected remove(): void {
    const outlet = this.outlet();
    if (!outlet || !confirm(`Delete the outlet "${outlet.name}"? This can't be undone.`)) {
      return;
    }
    this.deleting.set(true);
    this.deleteError.set(null);
    this.org.deleteOutlet(outlet.id).subscribe({
      next: () => void this.router.navigateByUrl('/outlets'),
      error: (err: unknown) => {
        this.deleting.set(false);
        this.deleteError.set(apiErrorMessage(err));
      },
    });
  }

  private show(outlet: Outlet): void {
    this.outlet.set(outlet);
    this.form.reset({
      name: outlet.name,
      code: outlet.code,
      address: outlet.address,
      is_active: outlet.is_active,
    });
  }
}
