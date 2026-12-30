import { Component, computed, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import {
  catchError,
  debounceTime,
  distinctUntilChanged,
  EMPTY,
  map,
  startWith,
  Subject,
  switchMap,
  tap,
} from 'rxjs';

import { apiErrorMessage } from '../../../core/api-error';
import { AuthService } from '../../../core/auth/auth.service';
import { CUSTOMER_PAGE_SIZE, CustomerPage } from '../sales.models';
import { SalesService } from '../sales.service';

/** How long to wait after the last keystroke before searching. */
export const SEARCH_DELAY_MS = 300;

/**
 * /customers: customers by name, searched on the server (there can be many),
 * at most CUSTOMER_PAGE_SIZE at a time. New customers are added on /customers/new.
 */
@Component({
  selector: 'app-customer-list',
  imports: [RouterLink],
  templateUrl: './customer-list.html',
  styleUrl: '../sales-page.scss',
})
export class CustomerList implements OnInit {
  private readonly sales = inject(SalesService);
  private readonly auth = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly pageSize = CUSTOMER_PAGE_SIZE;
  protected readonly page = signal<CustomerPage | null>(null);
  protected readonly loading = signal(true);
  protected readonly loadError = signal<string | null>(null);
  protected readonly canCreate = computed(() => this.auth.can('customers', 'create'));

  /** The search the shown page belongs to. */
  protected readonly query = signal('');
  private readonly typed = new Subject<string>();

  ngOnInit(): void {
    this.typed
      .pipe(
        debounceTime(SEARCH_DELAY_MS),
        map((q) => q.trim()),
        startWith(''),
        distinctUntilChanged(),
        tap(() => {
          this.loading.set(true);
          this.loadError.set(null);
        }),
        // A newer search cancels the request of an older one.
        switchMap((q) =>
          this.sales.customers(q).pipe(
            tap((page) => {
              this.query.set(q);
              this.page.set(page);
              this.loading.set(false);
            }),
            catchError((err: unknown) => {
              this.loading.set(false);
              this.loadError.set(apiErrorMessage(err));
              return EMPTY;
            }),
          ),
        ),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe();
  }

  protected search(value: string): void {
    this.typed.next(value);
  }
}
