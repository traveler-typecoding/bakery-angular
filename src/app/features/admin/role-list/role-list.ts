import { Component, inject, OnInit, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';

import { apiErrorMessage } from '../../../core/api-error';
import { ROLE_CODE_PATTERN, Role, suggestCode } from '../access.models';
import { AccessService } from '../access.service';

/** /admin/roles: every group, and a form to create one. */
@Component({
  selector: 'app-role-list',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './role-list.html',
  styleUrl: './role-list.scss',
})
export class RoleList implements OnInit {
  private readonly access = inject(AccessService);
  private readonly router = inject(Router);

  protected readonly roles = signal<Role[] | null>(null);
  protected readonly loadError = signal<string | null>(null);

  protected readonly form = inject(NonNullableFormBuilder).group({
    name: ['', [Validators.required, Validators.maxLength(100)]],
    code: ['', [Validators.required, Validators.pattern(ROLE_CODE_PATTERN)]],
  });
  protected readonly creating = signal(false);
  protected readonly createError = signal<string | null>(null);

  // Keep suggesting the code from the name until the user edits the code.
  private codeEdited = false;

  ngOnInit(): void {
    this.access.roles().subscribe({
      next: (roles) => this.roles.set(roles),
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
    const { code, name } = this.form.getRawValue();
    this.creating.set(true);
    this.createError.set(null);
    this.access.createRole(code.trim(), name.trim()).subscribe({
      next: (role) => void this.router.navigate(['/admin/roles', role.id]),
      error: (err: unknown) => {
        this.creating.set(false);
        this.createError.set(apiErrorMessage(err));
      },
    });
  }
}
