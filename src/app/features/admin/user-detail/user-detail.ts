import { Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';

import { apiErrorMessage } from '../../../core/api-error';
import { AuthService } from '../../../core/auth/auth.service';
import {
  ACTIONS,
  MAX_PASSWORD_LENGTH,
  MIN_PASSWORD_LENGTH,
  USERNAME_PATTERN,
  Effect,
  effectivePermissions,
  rolePermissions,
  label,
  Override,
  Permission,
  ResourceRow,
  resourceRows,
  Role,
  sameOverrides,
  sameSet,
  UserAccess,
} from '../access.models';
import { AccessService } from '../access.service';
import { UserJobs } from '../user-jobs/user-jobs';

interface Status {
  ok: boolean;
  text: string;
}

/** A cell's choice: follow the roles (''), or override for this user. */
type Choice = '' | Effect;

const APPLIES_LATER = 'The user gets the change when their session refreshes (within 15 minutes).';

/**
 * /admin/users/:id: a user's account (name, username, login on/off,
 * password), outlet and position (UserJobs), roles and personal allow/deny
 * overrides. Each card saves on its own and keeps the unsaved edits of the
 * others.
 */
@Component({
  selector: 'app-user-detail',
  imports: [ReactiveFormsModule, RouterLink, UserJobs],
  templateUrl: './user-detail.html',
  styleUrl: './user-detail.scss',
})
export class UserDetail implements OnInit {
  private readonly access = inject(AccessService);
  private readonly auth = inject(AuthService);
  private readonly fb = inject(NonNullableFormBuilder);

  /** Route parameter :id. */
  readonly id = input.required<string>();

  protected readonly actions = ACTIONS;
  protected readonly label = label;
  protected readonly minPassword = MIN_PASSWORD_LENGTH;

  /** The page shows the logged-in super admin's own account. */
  protected readonly isSelf = computed(() => this.auth.user()?.id === Number(this.id()));

  protected readonly accountForm = this.fb.group({
    full_name: ['', [Validators.required, Validators.maxLength(100)]],
    username: ['', [Validators.required, Validators.pattern(USERNAME_PATTERN)]],
    login_active: [true],
  });
  protected readonly savingAccount = signal(false);
  protected readonly accountStatus = signal<Status | null>(null);

  protected readonly passwordForm = this.fb.group({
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
  protected readonly savingPassword = signal(false);
  protected readonly passwordMismatch = signal(false);
  protected readonly passwordStatus = signal<Status | null>(null);

  protected readonly user = signal<UserAccess | null>(null);
  private readonly allRoles = signal<Role[]>([]);
  private readonly catalog = signal<Permission[]>([]);
  protected readonly rows = signal<ResourceRow[]>([]);
  protected readonly loadError = signal<string | null>(null);

  /** Roles that can be given here: all but the built-in super_admin. */
  protected readonly editableRoles = computed(() => this.allRoles().filter((r) => !r.built_in));

  protected readonly userRoles = signal<ReadonlySet<string>>(new Set());
  private readonly savedUserRoles = signal<ReadonlySet<string>>(new Set());
  protected readonly userRolesDirty = computed(
    () => !sameSet(this.userRoles(), this.savedUserRoles()),
  );
  protected readonly savingUserRoles = signal(false);
  protected readonly userRolesStatus = signal<Status | null>(null);

  protected readonly overrides = signal<ReadonlyMap<string, Effect>>(new Map());
  private readonly savedOverrides = signal<ReadonlyMap<string, Effect>>(new Map());
  protected readonly overridesDirty = computed(
    () => !sameOverrides(this.overrides(), this.savedOverrides()),
  );
  protected readonly savingOverrides = signal(false);
  protected readonly overridesStatus = signal<Status | null>(null);

  /** What the ticked roles give, and the result after overrides (includes unsaved changes). */
  protected readonly fromRoles = computed(() => rolePermissions(this.userRoles(), this.allRoles()));
  protected readonly effective = computed(() =>
    effectivePermissions(this.userRoles(), this.allRoles(), this.overrides(), this.catalog()),
  );

  ngOnInit(): void {
    const id = Number(this.id());
    forkJoin({
      user: this.access.user(id),
      roles: this.access.roles(),
      catalog: this.access.permissions(),
    }).subscribe({
      next: ({ user, roles, catalog }) => {
        this.allRoles.set(roles);
        this.catalog.set(catalog);
        this.rows.set(resourceRows(catalog));
        this.user.set(user);
        this.resetAccount(user);
        this.resetUserRoles(user);
        this.resetOverrides(user);
      },
      error: (err: unknown) => this.loadError.set(apiErrorMessage(err)),
    });
  }

  protected saveAccount(): void {
    const user = this.user();
    if (!user || this.accountForm.invalid) {
      this.accountForm.markAllAsTouched();
      return;
    }
    const v = this.accountForm.getRawValue();
    this.savingAccount.set(true);
    this.accountStatus.set(null);
    this.access
      .updateUser(user.id, {
        username: v.username.trim(),
        full_name: v.full_name.trim(),
        login_active: v.login_active,
      })
      .subscribe({
        next: (updated) => {
          this.savingAccount.set(false);
          this.user.set(updated);
          this.resetAccount(updated);
          this.accountStatus.set({ ok: true, text: 'Account saved.' });
        },
        error: (err: unknown) => {
          this.savingAccount.set(false);
          this.accountStatus.set({ ok: false, text: apiErrorMessage(err) });
        },
      });
  }

  protected savePassword(): void {
    const user = this.user();
    const { password, confirm } = this.passwordForm.getRawValue();
    this.passwordMismatch.set(password !== confirm);
    if (!user || this.passwordForm.invalid || this.passwordMismatch()) {
      this.passwordForm.markAllAsTouched();
      return;
    }
    this.savingPassword.set(true);
    this.passwordStatus.set(null);
    this.access.setPassword(user.id, password).subscribe({
      next: () => {
        this.savingPassword.set(false);
        this.passwordForm.reset();
        this.passwordStatus.set({
          ok: true,
          text: 'Password set. The user has been logged out on every device.',
        });
      },
      error: (err: unknown) => {
        this.savingPassword.set(false);
        this.passwordStatus.set({ ok: false, text: apiErrorMessage(err) });
      },
    });
  }

  protected toggleRole(code: string): void {
    const next = new Set(this.userRoles());
    if (!next.delete(code)) {
      next.add(code);
    }
    this.userRoles.set(next);
    this.userRolesStatus.set(null);
  }

  protected choice(code: string): Choice {
    return this.overrides().get(code) ?? '';
  }

  protected setChoice(code: string, value: string): void {
    const next = new Map(this.overrides());
    if (value === 'allow' || value === 'deny') {
      next.set(code, value);
    } else {
      next.delete(code);
    }
    this.overrides.set(next);
    this.overridesStatus.set(null);
  }

  protected discardUserRoles(): void {
    this.userRoles.set(this.savedUserRoles());
    this.userRolesStatus.set(null);
  }

  protected discardOverrides(): void {
    this.overrides.set(this.savedOverrides());
    this.overridesStatus.set(null);
  }

  protected saveUserRoles(): void {
    const user = this.user();
    if (!user) {
      return;
    }
    this.savingUserRoles.set(true);
    this.userRolesStatus.set(null);
    this.access.setUserRoles(user.id, [...this.userRoles()].sort()).subscribe({
      next: (updated) => {
        this.savingUserRoles.set(false);
        this.user.set(updated);
        this.resetUserRoles(updated); // unsaved override edits stay as they are
        this.userRolesStatus.set({ ok: true, text: `Roles saved. ${APPLIES_LATER}` });
      },
      error: (err: unknown) => {
        this.savingUserRoles.set(false);
        this.userRolesStatus.set({ ok: false, text: apiErrorMessage(err) });
      },
    });
  }

  protected saveOverrides(): void {
    const user = this.user();
    if (!user) {
      return;
    }
    const list: Override[] = [...this.overrides()]
      .map(([permission, effect]) => ({ permission, effect }))
      .sort((a, b) => a.permission.localeCompare(b.permission));
    this.savingOverrides.set(true);
    this.overridesStatus.set(null);
    this.access.setUserOverrides(user.id, list).subscribe({
      next: (updated) => {
        this.savingOverrides.set(false);
        this.user.set(updated);
        this.resetOverrides(updated); // unsaved role edits stay as they are
        this.overridesStatus.set({ ok: true, text: `Permissions saved. ${APPLIES_LATER}` });
      },
      error: (err: unknown) => {
        this.savingOverrides.set(false);
        this.overridesStatus.set({ ok: false, text: apiErrorMessage(err) });
      },
    });
  }

  private resetAccount(user: UserAccess): void {
    this.accountForm.reset({
      full_name: user.full_name,
      username: user.username,
      login_active: user.login_active,
    });
    // The backend refuses to turn off your own login; don't offer it.
    if (this.isSelf()) {
      this.accountForm.controls.login_active.disable();
    }
  }

  private resetUserRoles(user: UserAccess): void {
    // super_admin is not editable here; it is shown separately.
    const codes = new Set(user.roles.filter((code) => !this.isBuiltIn(code)));
    this.savedUserRoles.set(codes);
    this.userRoles.set(codes);
  }

  private resetOverrides(user: UserAccess): void {
    const map = new Map(user.overrides.map((o) => [o.permission, o.effect] as const));
    this.savedOverrides.set(map);
    this.overrides.set(map);
  }

  private isBuiltIn(code: string): boolean {
    return this.allRoles().some((r) => r.code === code && r.built_in);
  }
}
