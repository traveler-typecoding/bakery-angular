import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { apiErrorMessage } from '../../../core/api-error';
import { AuthService } from '../../../core/auth/auth.service';
import {
  byName,
  MAX_NAME_LENGTH,
  Position,
  POSITION_CODE_PATTERN,
  suggestPositionCode,
} from '../org.models';
import { OrgService } from '../org.service';

interface Status {
  ok: boolean;
  text: string;
}

/** /positions: every job title, and a form to add one (with positions.create). */
@Component({
  selector: 'app-position-list',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './position-list.html',
  styleUrl: './position-list.scss',
})
export class PositionList implements OnInit {
  private readonly org = inject(OrgService);
  private readonly auth = inject(AuthService);

  protected readonly positions = signal<Position[] | null>(null);
  protected readonly loadError = signal<string | null>(null);
  protected readonly canCreate = computed(() => this.auth.can('positions', 'create'));

  protected readonly form = inject(NonNullableFormBuilder).group({
    name: ['', [Validators.required, Validators.maxLength(MAX_NAME_LENGTH)]],
    code: ['', [Validators.required, Validators.pattern(POSITION_CODE_PATTERN)]],
  });
  protected readonly creating = signal(false);
  protected readonly createStatus = signal<Status | null>(null);

  // Keep suggesting the code from the name until the user edits the code.
  private codeEdited = false;

  ngOnInit(): void {
    this.org.positions().subscribe({
      next: (list) => this.positions.set(list),
      error: (err: unknown) => this.loadError.set(apiErrorMessage(err)),
    });
  }

  protected nameChanged(): void {
    if (!this.codeEdited) {
      this.form.controls.code.setValue(suggestPositionCode(this.form.controls.name.value));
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
    this.org.createPosition({ code: v.code.trim(), name: v.name.trim() }).subscribe({
      next: (position) => {
        this.creating.set(false);
        this.positions.update((list) => [...(list ?? []), position].sort(byName));
        this.form.reset();
        this.codeEdited = false;
        this.createStatus.set({ ok: true, text: `Position ${position.name} added.` });
      },
      error: (err: unknown) => {
        this.creating.set(false);
        this.createStatus.set({ ok: false, text: apiErrorMessage(err) });
      },
    });
  }
}
