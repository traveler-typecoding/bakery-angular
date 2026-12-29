import { Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';

import { apiErrorMessage } from '../../../core/api-error';
import { AuthService } from '../../../core/auth/auth.service';
import { MAX_NAME_LENGTH, Position, POSITION_CODE_PATTERN } from '../org.models';
import { OrgService } from '../org.service';

interface Status {
  ok: boolean;
  text: string;
}

/**
 * /positions/:id: a position's details. Editing needs positions.update,
 * deleting positions.delete; without them the page is read-only.
 */
@Component({
  selector: 'app-position-detail',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './position-detail.html',
  styleUrl: './position-detail.scss',
})
export class PositionDetail implements OnInit {
  private readonly org = inject(OrgService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  /** Route parameter :id. */
  readonly id = input.required<string>();

  protected readonly position = signal<Position | null>(null);
  protected readonly loadError = signal<string | null>(null);
  protected readonly canUpdate = computed(() => this.auth.can('positions', 'update'));
  protected readonly canDelete = computed(() => this.auth.can('positions', 'delete'));

  protected readonly form = inject(NonNullableFormBuilder).group({
    name: ['', [Validators.required, Validators.maxLength(MAX_NAME_LENGTH)]],
    code: ['', [Validators.required, Validators.pattern(POSITION_CODE_PATTERN)]],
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
    this.org.position(Number(this.id())).subscribe({
      next: (position) => this.show(position),
      error: (err: unknown) => this.loadError.set(apiErrorMessage(err)),
    });
  }

  protected save(): void {
    const position = this.position();
    if (!position || this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    this.saving.set(true);
    this.saveStatus.set(null);
    this.org
      .updatePosition(position.id, {
        code: v.code.trim(),
        name: v.name.trim(),
        is_active: v.is_active,
      })
      .subscribe({
        next: (updated) => {
          this.saving.set(false);
          this.show(updated);
          this.saveStatus.set({ ok: true, text: 'Position saved.' });
        },
        error: (err: unknown) => {
          this.saving.set(false);
          this.saveStatus.set({ ok: false, text: apiErrorMessage(err) });
        },
      });
  }

  protected remove(): void {
    const position = this.position();
    if (!position || !confirm(`Delete the position "${position.name}"? This can't be undone.`)) {
      return;
    }
    this.deleting.set(true);
    this.deleteError.set(null);
    this.org.deletePosition(position.id).subscribe({
      next: () => void this.router.navigateByUrl('/positions'),
      error: (err: unknown) => {
        this.deleting.set(false);
        this.deleteError.set(apiErrorMessage(err));
      },
    });
  }

  private show(position: Position): void {
    this.position.set(position);
    this.form.reset({ name: position.name, code: position.code, is_active: position.is_active });
  }
}
