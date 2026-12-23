import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';

import { apiErrorMessage } from '../../../core/api-error';
import {
  MAX_PASSWORD_LENGTH,
  MIN_PASSWORD_LENGTH,
  Role,
  suggestUsername,
  today,
  USERNAME_PATTERN,
} from '../access.models';
import { AccessService } from '../access.service';

/** /admin/users/new: create a login together with its employee record. */
@Component({
  selector: 'app-user-new',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './user-new.html',
  styleUrl: './user-new.scss',
})
export class UserNew implements OnInit {
  private readonly access = inject(AccessService);
  private readonly router = inject(Router);

  protected readonly minPassword = MIN_PASSWORD_LENGTH;

  protected readonly form = inject(NonNullableFormBuilder).group({
    full_name: ['', [Validators.required, Validators.maxLength(100)]],
    employee_no: ['', [Validators.required, Validators.maxLength(50)]],
    hire_date: [today(), Validators.required],
    username: ['', [Validators.required, Validators.pattern(USERNAME_PATTERN)]],
    password: [
      '',
      [
        Validators.required,
        Validators.minLength(MIN_PASSWORD_LENGTH),
        Validators.maxLength(MAX_PASSWORD_LENGTH),
      ],
    ],
    confirm: ['', Validators.required],
  });

  private readonly allRoles = signal<Role[]>([]);
  /** Roles that can be given here: all but the built-in super_admin. */
  protected readonly editableRoles = computed(() => this.allRoles().filter((r) => !r.built_in));
  protected readonly userRoles = signal<ReadonlySet<string>>(new Set());

  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly mismatch = signal(false);

  // Keep suggesting the username from the name until the user edits it.
  private usernameEdited = false;

  ngOnInit(): void {
    this.access.roles().subscribe({
      next: (roles) => this.allRoles.set(roles),
      error: (err: unknown) => this.error.set(apiErrorMessage(err)),
    });
  }

  protected nameChanged(): void {
    if (!this.usernameEdited) {
      this.form.controls.username.setValue(suggestUsername(this.form.controls.full_name.value));
    }
  }

  protected usernameChanged(): void {
    this.usernameEdited = this.form.controls.username.value !== '';
  }

  protected toggleRole(code: string): void {
    const next = new Set(this.userRoles());
    if (!next.delete(code)) {
      next.add(code);
    }
    this.userRoles.set(next);
  }

  protected create(): void {
    const v = this.form.getRawValue();
    this.mismatch.set(v.password !== v.confirm);
    if (this.form.invalid || this.mismatch()) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    this.error.set(null);
    this.access
      .createUser({
        username: v.username.trim(),
        password: v.password,
        full_name: v.full_name.trim(),
        employee_no: v.employee_no.trim(),
        hire_date: v.hire_date,
        roles: [...this.userRoles()].sort(),
      })
      .subscribe({
        next: (user) => void this.router.navigate(['/admin/users', user.id]),
        error: (err: unknown) => {
          this.saving.set(false);
          this.error.set(apiErrorMessage(err));
        },
      });
  }
}
