import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { apiErrorMessage } from '../../../core/api-error';
import { AuthService } from '../../../core/auth/auth.service';
import { Item, itemTypeLabel } from '../inventory.models';
import { InventoryService } from '../inventory.service';

/** /items: every item, filterable by name or SKU. New items are added on /items/new. */
@Component({
  selector: 'app-item-list',
  imports: [RouterLink],
  templateUrl: './item-list.html',
  styleUrl: '../inventory-page.scss',
})
export class ItemList implements OnInit {
  private readonly inventory = inject(InventoryService);
  private readonly auth = inject(AuthService);

  protected readonly itemTypeLabel = itemTypeLabel;

  protected readonly items = signal<Item[] | null>(null);
  protected readonly loadError = signal<string | null>(null);
  protected readonly canCreate = computed(() => this.auth.can('items', 'create'));

  protected readonly query = signal('');
  protected readonly filtered = computed(() => {
    const q = this.query().trim().toLowerCase();
    const list = this.items() ?? [];
    return q
      ? list.filter((i) => i.name.toLowerCase().includes(q) || i.sku.toLowerCase().includes(q))
      : list;
  });

  ngOnInit(): void {
    this.inventory.items().subscribe({
      next: (list) => this.items.set(list),
      error: (err: unknown) => this.loadError.set(apiErrorMessage(err)),
    });
  }
}
