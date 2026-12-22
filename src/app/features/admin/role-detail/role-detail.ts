import { Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';

import { apiErrorMessage } from '../../../core/api-error';
import { ACTIONS, label, ResourceRow, resourceRows, Role, sameSet } from '../access.models';
import { AccessService } from '../access.service';

interface Status {
  ok: boolean;
  text: string;
}

/** /admin/roles/:id: rename a group, choose its permissions, delete it. */
@Component({
  selector: 'app-role-detail',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './role-detail.html',
  styleUrl: './role-detail.scss',
})
export class RoleDetail implements OnInit {
  private readonly access = inject(AccessService);
  private readonly router = inject(Router);

  /** Route parameter :id. */
  readonly id = input.required<string>();

  protected readonly actions = ACTIONS;
  protected readonly label = label;

  protected readonly role = signal<Role | null>(null);
  protected readonly rows = signal<ResourceRow[]>([]);
  protected readonly loadError = signal<string | null>(null);

  // A FormGroup (not a lone control) so <form (ngSubmit)> is handled by
  // Angular; without it the browser submits the form and reloads the page.
  protected readonly renameForm = inject(NonNullableFormBuilder).group({
    name: ['', [Validators.required, Validators.maxLength(100)]],
  });
  protected readonly name = this.renameForm.controls.name;
  protected readonly renaming = signal(false);
  protected readonly nameStatus = signal<Status | null>(null);

  /** Permission codes ticked on the page, and as last saved. */
  protected readonly selected = signal<ReadonlySet<string>>(new Set());
  private readonly saved = signal<ReadonlySet<string>>(new Set());
  protected readonly dirty = computed(() => !sameSet(this.selected(), this.saved()));
  protected readonly saving = signal(false);
  protected readonly permStatus = signal<Status | null>(null);

  protected readonly deleting = signal(false);
  protected readonly deleteError = signal<string | null>(null);

  ngOnInit(): void {
    const id = Number(this.id());
    forkJoin({ role: this.access.role(id), catalog: this.access.permissions() }).subscribe({
      next: ({ role, catalog }) => {
        this.rows.set(resourceRows(catalog));
        this.show(role);
      },
      error: (err: unknown) => this.loadError.set(apiErrorMessage(err)),
    });
  }

  protected isChecked(code: string | undefined): boolean {
    return code !== undefined && this.selected().has(code);
  }

  protected toggle(code: string): void {
    const next = new Set(this.selected());
    if (!next.delete(code)) {
      next.add(code);
    }
    this.selected.set(next);
    this.permStatus.set(null);
  }

  /** Whether every permission of the row is ticked. */
  protected rowChecked(row: ResourceRow): boolean {
    return this.rowCodes(row).every((c) => this.selected().has(c));
  }

  /** Ticks every permission of the row, or clears them if all are ticked. */
  protected toggleRow(row: ResourceRow): void {
    const all = this.rowChecked(row);
    const next = new Set(this.selected());
    for (const code of this.rowCodes(row)) {
      if (all) {
        next.delete(code);
      } else {
        next.add(code);
      }
    }
    this.selected.set(next);
    this.permStatus.set(null);
  }

  protected discard(): void {
    this.selected.set(this.saved());
    this.permStatus.set(null);
  }

  protected rename(): void {
    const role = this.role();
    if (!role || this.name.invalid) {
      this.name.markAsTouched();
      return;
    }
    this.renaming.set(true);
    this.nameStatus.set(null);
    this.access.renameRole(role.id, this.name.value.trim()).subscribe({
      next: (updated) => {
        this.renaming.set(false);
        this.role.set(updated);
        this.name.setValue(updated.name);
        this.nameStatus.set({ ok: true, text: 'Name saved.' });
      },
      error: (err: unknown) => {
        this.renaming.set(false);
        this.nameStatus.set({ ok: false, text: apiErrorMessage(err) });
      },
    });
  }

  protected savePermissions(): void {
    const role = this.role();
    if (!role) {
      return;
    }
    this.saving.set(true);
    this.permStatus.set(null);
    this.access.setRolePermissions(role.id, [...this.selected()].sort()).subscribe({
      next: (updated) => {
        this.saving.set(false);
        this.show(updated);
        this.permStatus.set({
          ok: true,
          text: 'Permissions saved. Users get them when their session refreshes (within 15 minutes).',
        });
      },
      error: (err: unknown) => {
        this.saving.set(false);
        this.permStatus.set({ ok: false, text: apiErrorMessage(err) });
      },
    });
  }

  protected remove(): void {
    const role = this.role();
    if (!role || !confirm(`Delete the group "${role.name}"? This can't be undone.`)) {
      return;
    }
    this.deleting.set(true);
    this.deleteError.set(null);
    this.access.deleteRole(role.id).subscribe({
      next: () => void this.router.navigateByUrl('/admin/roles'),
      error: (err: unknown) => {
        this.deleting.set(false);
        this.deleteError.set(apiErrorMessage(err));
      },
    });
  }

  private show(role: Role): void {
    const perms = new Set(role.permissions);
    this.role.set(role);
    this.name.setValue(role.name);
    this.saved.set(perms);
    this.selected.set(perms);
    if (role.built_in) {
      this.name.disable();
    }
  }

  private rowCodes(row: ResourceRow): string[] {
    return ACTIONS.map((a) => row.codes[a]).filter((c): c is string => c !== undefined);
  }
}
