import { Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';

import { apiErrorMessage } from '../../../core/api-error';
import { AuthService } from '../../../core/auth/auth.service';
import { CODE_PATTERN, ItemCategory, MAX_NAME_LENGTH } from '../inventory.models';
import { InventoryService } from '../inventory.service';

interface Status {
  ok: boolean;
  text: string;
}

/**
 * /item-categories/:id: a category's details. Editing needs
 * item_categories.update, deleting item_categories.delete; without them the
 * page is read-only.
 */
@Component({
  selector: 'app-category-detail',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './category-detail.html',
  styleUrl: '../inventory-page.scss',
})
export class CategoryDetail implements OnInit {
  private readonly inventory = inject(InventoryService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  /** Route parameter :id. */
  readonly id = input.required<string>();

  protected readonly category = signal<ItemCategory | null>(null);
  protected readonly loadError = signal<string | null>(null);
  protected readonly canUpdate = computed(() => this.auth.can('item_categories', 'update'));
  protected readonly canDelete = computed(() => this.auth.can('item_categories', 'delete'));

  protected readonly form = inject(NonNullableFormBuilder).group({
    name: ['', [Validators.required, Validators.maxLength(MAX_NAME_LENGTH)]],
    code: ['', [Validators.required, Validators.pattern(CODE_PATTERN)]],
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
    this.inventory.category(Number(this.id())).subscribe({
      next: (category) => this.show(category),
      error: (err: unknown) => this.loadError.set(apiErrorMessage(err)),
    });
  }

  protected save(): void {
    const category = this.category();
    if (!category || this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    this.saving.set(true);
    this.saveStatus.set(null);
    this.inventory
      .updateCategory(category.id, {
        code: v.code.trim().toUpperCase(),
        name: v.name.trim(),
        is_active: v.is_active,
      })
      .subscribe({
        next: (updated) => {
          this.saving.set(false);
          this.show(updated);
          this.saveStatus.set({ ok: true, text: 'Category saved.' });
        },
        error: (err: unknown) => {
          this.saving.set(false);
          this.saveStatus.set({ ok: false, text: apiErrorMessage(err) });
        },
      });
  }

  protected remove(): void {
    const category = this.category();
    if (!category || !confirm(`Delete the category "${category.name}"? This can't be undone.`)) {
      return;
    }
    this.deleting.set(true);
    this.deleteError.set(null);
    this.inventory.deleteCategory(category.id).subscribe({
      next: () => void this.router.navigateByUrl('/item-categories'),
      error: (err: unknown) => {
        this.deleting.set(false);
        this.deleteError.set(apiErrorMessage(err));
      },
    });
  }

  private show(category: ItemCategory): void {
    this.category.set(category);
    this.form.reset({ name: category.name, code: category.code, is_active: category.is_active });
  }
}
