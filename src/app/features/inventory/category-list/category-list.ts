import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { apiErrorMessage } from '../../../core/api-error';
import { AuthService } from '../../../core/auth/auth.service';
import {
  byName,
  CODE_PATTERN,
  ItemCategory,
  MAX_NAME_LENGTH,
  suggestCode,
} from '../inventory.models';
import { InventoryService } from '../inventory.service';

interface Status {
  ok: boolean;
  text: string;
}

/** /item-categories: every item category, and a form to add one (with item_categories.create). */
@Component({
  selector: 'app-category-list',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './category-list.html',
  styleUrl: '../inventory-page.scss',
})
export class CategoryList implements OnInit {
  private readonly inventory = inject(InventoryService);
  private readonly auth = inject(AuthService);

  protected readonly categories = signal<ItemCategory[] | null>(null);
  protected readonly loadError = signal<string | null>(null);
  protected readonly canCreate = computed(() => this.auth.can('item_categories', 'create'));

  protected readonly form = inject(NonNullableFormBuilder).group({
    name: ['', [Validators.required, Validators.maxLength(MAX_NAME_LENGTH)]],
    code: ['', [Validators.required, Validators.pattern(CODE_PATTERN)]],
  });
  protected readonly creating = signal(false);
  protected readonly createStatus = signal<Status | null>(null);

  // Keep suggesting the code from the name until the user edits the code.
  private codeEdited = false;

  ngOnInit(): void {
    this.inventory.categories().subscribe({
      next: (list) => this.categories.set(list),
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
    const v = this.form.getRawValue();
    this.creating.set(true);
    this.createStatus.set(null);
    this.inventory
      .createCategory({ code: v.code.trim().toUpperCase(), name: v.name.trim() })
      .subscribe({
        next: (category) => {
          this.creating.set(false);
          this.categories.update((list) => [...(list ?? []), category].sort(byName));
          this.form.reset();
          this.codeEdited = false;
          this.createStatus.set({ ok: true, text: `Category ${category.name} added.` });
        },
        error: (err: unknown) => {
          this.creating.set(false);
          this.createStatus.set({ ok: false, text: apiErrorMessage(err) });
        },
      });
  }
}
