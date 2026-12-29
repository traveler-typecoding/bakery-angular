import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { apiErrorMessage } from '../../../core/api-error';
import { AuthService } from '../../../core/auth/auth.service';
import {
  byName,
  MAX_ADDRESS_LENGTH,
  MAX_NAME_LENGTH,
  Outlet,
  OUTLET_CODE_PATTERN,
  suggestOutletCode,
} from '../org.models';
import { OrgService } from '../org.service';

interface Status {
  ok: boolean;
  text: string;
}

/** /outlets: every outlet, and a form to add one (with outlets.create). */
@Component({
  selector: 'app-outlet-list',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './outlet-list.html',
  styleUrl: './outlet-list.scss',
})
export class OutletList implements OnInit {
  private readonly org = inject(OrgService);
  private readonly auth = inject(AuthService);

  protected readonly outlets = signal<Outlet[] | null>(null);
  protected readonly loadError = signal<string | null>(null);
  protected readonly canCreate = computed(() => this.auth.can('outlets', 'create'));

  protected readonly form = inject(NonNullableFormBuilder).group({
    name: ['', [Validators.required, Validators.maxLength(MAX_NAME_LENGTH)]],
    code: ['', [Validators.required, Validators.pattern(OUTLET_CODE_PATTERN)]],
    address: ['', Validators.maxLength(MAX_ADDRESS_LENGTH)],
  });
  protected readonly creating = signal(false);
  protected readonly createStatus = signal<Status | null>(null);

  // Keep suggesting the code from the name until the user edits the code.
  private codeEdited = false;

  ngOnInit(): void {
    this.org.outlets().subscribe({
      next: (list) => this.outlets.set(list),
      error: (err: unknown) => this.loadError.set(apiErrorMessage(err)),
    });
  }

  protected nameChanged(): void {
    if (!this.codeEdited) {
      this.form.controls.code.setValue(suggestOutletCode(this.form.controls.name.value));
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
    this.org
      .createOutlet({
        code: v.code.trim().toUpperCase(),
        name: v.name.trim(),
        address: v.address.trim(),
      })
      .subscribe({
        next: (outlet) => {
          this.creating.set(false);
          this.outlets.update((list) => [...(list ?? []), outlet].sort(byName));
          this.form.reset();
          this.codeEdited = false;
          this.createStatus.set({ ok: true, text: `Outlet ${outlet.name} added.` });
        },
        error: (err: unknown) => {
          this.creating.set(false);
          this.createStatus.set({ ok: false, text: apiErrorMessage(err) });
        },
      });
  }
}
