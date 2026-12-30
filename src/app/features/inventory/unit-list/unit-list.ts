import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { apiErrorMessage } from '../../../core/api-error';
import { AuthService } from '../../../core/auth/auth.service';
import {
  byName,
  conversion,
  Dimension,
  dimensionLabel,
  DIMENSIONS,
  greaterThanZero,
  MAX_NAME_LENGTH,
  TO_BASE_PATTERN,
  Unit,
  UNIT_CODE_PATTERN,
} from '../inventory.models';
import { InventoryService } from '../inventory.service';

interface Status {
  ok: boolean;
  text: string;
}

/** /units: every unit of measure, and a form to add one (with units.create). */
@Component({
  selector: 'app-unit-list',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './unit-list.html',
  styleUrl: '../inventory-page.scss',
})
export class UnitList implements OnInit {
  private readonly inventory = inject(InventoryService);
  private readonly auth = inject(AuthService);

  protected readonly dimensions = DIMENSIONS;
  protected readonly dimensionLabel = dimensionLabel;
  protected readonly conversion = conversion;

  protected readonly units = signal<Unit[] | null>(null);
  protected readonly loadError = signal<string | null>(null);
  protected readonly canCreate = computed(() => this.auth.can('units', 'create'));

  protected readonly form = inject(NonNullableFormBuilder).group({
    name: ['', [Validators.required, Validators.maxLength(MAX_NAME_LENGTH)]],
    code: ['', [Validators.required, Validators.pattern(UNIT_CODE_PATTERN)]],
    dimension: ['mass' as Dimension, Validators.required],
    to_base: ['', [Validators.required, Validators.pattern(TO_BASE_PATTERN), greaterThanZero]],
  });
  private readonly value = toSignal(this.form.valueChanges, { initialValue: this.form.value });
  /** "1 kg = 1000 g" for what is typed so far. */
  protected readonly preview = computed(() => {
    const v = this.value();
    return conversion(v.code ?? '', v.dimension ?? 'mass', v.to_base ?? '');
  });
  protected readonly baseUnit = computed(
    () => DIMENSIONS.find((d) => d.value === this.value().dimension)?.base ?? '',
  );
  protected readonly creating = signal(false);
  protected readonly createStatus = signal<Status | null>(null);

  ngOnInit(): void {
    this.inventory.units().subscribe({
      next: (list) => this.units.set(list),
      error: (err: unknown) => this.loadError.set(apiErrorMessage(err)),
    });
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
      .createUnit({
        code: v.code.trim().toLowerCase(),
        name: v.name.trim(),
        dimension: v.dimension,
        to_base: v.to_base.trim(),
      })
      .subscribe({
        next: (unit) => {
          this.creating.set(false);
          this.units.update((list) => [...(list ?? []), unit].sort(byName));
          this.form.reset();
          this.createStatus.set({ ok: true, text: `Unit ${unit.name} added.` });
        },
        error: (err: unknown) => {
          this.creating.set(false);
          this.createStatus.set({ ok: false, text: apiErrorMessage(err) });
        },
      });
  }
}
