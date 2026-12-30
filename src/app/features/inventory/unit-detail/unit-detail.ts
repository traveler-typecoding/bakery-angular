import { Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';

import { apiErrorMessage } from '../../../core/api-error';
import { AuthService } from '../../../core/auth/auth.service';
import {
  conversion,
  Dimension,
  dimensionLabel,
  DIMENSIONS,
  greaterThanZero,
  MAX_NAME_LENGTH,
  plainNumber,
  TO_BASE_PATTERN,
  Unit,
  UNIT_CODE_PATTERN,
} from '../inventory.models';
import { InventoryService } from '../inventory.service';

interface Status {
  ok: boolean;
  text: string;
}

/**
 * /units/:id: a unit's details. Editing needs units.update, deleting
 * units.delete; without them the page is read-only. Once items use the unit,
 * its dimension and conversion are fixed (the backend refuses a change).
 */
@Component({
  selector: 'app-unit-detail',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './unit-detail.html',
  styleUrl: '../inventory-page.scss',
})
export class UnitDetail implements OnInit {
  private readonly inventory = inject(InventoryService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  /** Route parameter :id. */
  readonly id = input.required<string>();

  protected readonly dimensions = DIMENSIONS;
  protected readonly dimensionLabel = dimensionLabel;
  protected readonly conversion = conversion;

  protected readonly unit = signal<Unit | null>(null);
  protected readonly loadError = signal<string | null>(null);
  protected readonly canUpdate = computed(() => this.auth.can('units', 'update'));
  protected readonly canDelete = computed(() => this.auth.can('units', 'delete'));

  protected readonly form = inject(NonNullableFormBuilder).group({
    name: ['', [Validators.required, Validators.maxLength(MAX_NAME_LENGTH)]],
    code: ['', [Validators.required, Validators.pattern(UNIT_CODE_PATTERN)]],
    dimension: ['mass' as Dimension, Validators.required],
    to_base: ['', [Validators.required, Validators.pattern(TO_BASE_PATTERN), greaterThanZero]],
    is_active: [true],
  });
  private readonly value = toSignal(this.form.valueChanges, { initialValue: this.form.value });
  protected readonly baseUnit = computed(
    () =>
      DIMENSIONS.find((d) => d.value === (this.value().dimension ?? this.unit()?.dimension))
        ?.base ?? '',
  );
  protected readonly saving = signal(false);
  protected readonly saveStatus = signal<Status | null>(null);

  protected readonly deleting = signal(false);
  protected readonly deleteError = signal<string | null>(null);

  ngOnInit(): void {
    if (!this.canUpdate()) {
      this.form.disable();
    }
    this.inventory.unit(Number(this.id())).subscribe({
      next: (unit) => this.show(unit),
      error: (err: unknown) => this.loadError.set(apiErrorMessage(err)),
    });
  }

  protected save(): void {
    const unit = this.unit();
    if (!unit || this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    // getRawValue includes the fields locked because items use the unit.
    const v = this.form.getRawValue();
    this.saving.set(true);
    this.saveStatus.set(null);
    this.inventory
      .updateUnit(unit.id, {
        code: v.code.trim().toLowerCase(),
        name: v.name.trim(),
        dimension: v.dimension,
        to_base: v.to_base.trim(),
        is_active: v.is_active,
      })
      .subscribe({
        next: (updated) => {
          this.saving.set(false);
          this.show(updated);
          this.saveStatus.set({ ok: true, text: 'Unit saved.' });
        },
        error: (err: unknown) => {
          this.saving.set(false);
          this.saveStatus.set({ ok: false, text: apiErrorMessage(err) });
        },
      });
  }

  protected remove(): void {
    const unit = this.unit();
    if (!unit || !confirm(`Delete the unit "${unit.name}"? This can't be undone.`)) {
      return;
    }
    this.deleting.set(true);
    this.deleteError.set(null);
    this.inventory.deleteUnit(unit.id).subscribe({
      next: () => void this.router.navigateByUrl('/units'),
      error: (err: unknown) => {
        this.deleting.set(false);
        this.deleteError.set(apiErrorMessage(err));
      },
    });
  }

  private show(unit: Unit): void {
    this.unit.set(unit);
    this.form.reset({
      name: unit.name,
      code: unit.code,
      dimension: unit.dimension,
      to_base: plainNumber(unit.to_base),
      is_active: unit.is_active,
    });
    if (!this.canUpdate()) {
      return;
    }
    const { dimension, to_base } = this.form.controls;
    for (const control of [dimension, to_base]) {
      if (unit.item_count > 0) {
        control.disable();
      } else {
        control.enable();
      }
    }
  }
}
