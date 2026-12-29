import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';

import { apiErrorMessage } from '../../../core/api-error';
import { Outlet, Position } from '../../org/org.models';
import { OrgService } from '../../org/org.service';
import {
  MAX_PASSWORD_LENGTH,
  MIN_PASSWORD_LENGTH,
  Role,
  suggestUsername,
  today,
  USERNAME_PATTERN,
} from '../access.models';
import { AccessService } from '../access.service';

/**
 * /admin/users/new: create a login together with its employee record and,
 * optionally, their first job (outlet and position).
 */
@Component({
  selector: 'app-user-new',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './user-new.html',
  styleUrl: './user-new.scss',
})
export class UserNew implements OnInit {
  private readonly access = inject(AccessService);
  private readonly org = inject(OrgService);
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
    // First job: both, or neither (null).
    outlet_id: [null as number | null],
    position_id: [null as number | null],
  });

  private readonly allRoles = signal<Role[]>([]);
  /** Roles that can be given here: all but the built-in super_admin. */
  protected readonly editableRoles = computed(() => this.allRoles().filter((r) => !r.built_in));
  protected readonly userRoles = signal<ReadonlySet<string>>(new Set());

  /** Outlets and positions that can be chosen: the active ones. Null until loaded. */
  private readonly allOutlets = signal<Outlet[] | null>(null);
  private readonly allPositions = signal<Position[] | null>(null);
  protected readonly outlets = computed(() => (this.allOutlets() ?? []).filter((o) => o.is_active));
  protected readonly positions = computed(() =>
    (this.allPositions() ?? []).filter((p) => p.is_active),
  );
  protected readonly outletsLoaded = computed(() => this.allOutlets() !== null);
  protected readonly positionsLoaded = computed(() => this.allPositions() !== null);
  /** Shown after a submit with only one of outlet and position chosen. */
  protected readonly jobIncomplete = signal(false);

  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly mismatch = signal(false);

  // Keep suggesting the username from the name until the user edits it.
  private usernameEdited = false;

  ngOnInit(): void {
    forkJoin({
      roles: this.access.roles(),
      outlets: this.org.outlets(),
      positions: this.org.positions(),
    }).subscribe({
      next: ({ roles, outlets, positions }) => {
        this.allRoles.set(roles);
        this.allOutlets.set(outlets);
        this.allPositions.set(positions);
      },
      error: (err: unknown) => this.error.set(apiErrorMessage(err)),
    });
  }

  constructor() {
    // Once the both-or-neither error shows, clear it as soon as it's fixed.
    this.form.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => {
      if (this.jobIncomplete()) {
        this.jobIncomplete.set(!this.jobComplete());
      }
    });
  }

  /** Both outlet and position chosen, or neither. */
  private jobComplete(): boolean {
    const { outlet_id, position_id } = this.form.getRawValue();
    return (outlet_id === null) === (position_id === null);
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
    this.jobIncomplete.set(!this.jobComplete());
    if (this.form.invalid || this.mismatch() || this.jobIncomplete()) {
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
        outlet_id: v.outlet_id,
        position_id: v.position_id,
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
