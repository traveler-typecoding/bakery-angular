import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';

import { API_BASE } from '../../core/api';
import { Customer, CUSTOMER_PAGE_SIZE, CustomerInput, CustomerPage } from './sales.models';

/** Calls /customers. Each call needs its own permission, e.g. customers.read. */
@Injectable({ providedIn: 'root' })
export class SalesService {
  private readonly http = inject(HttpClient);

  /** Customers whose name, email or phone contains `search`, by name. */
  customers(search = '', limit = CUSTOMER_PAGE_SIZE): Observable<CustomerPage> {
    let params = new HttpParams().set('limit', limit);
    if (search) {
      params = params.set('q', search);
    }
    return this.http
      .get<CustomerPage>(`${API_BASE}/customers`, { params })
      .pipe(map((r) => ({ customers: r.customers, has_more: r.has_more })));
  }

  customer(id: number): Observable<Customer> {
    return this.http.get<Customer>(`${API_BASE}/customers/${id}`);
  }

  createCustomer(customer: CustomerInput): Observable<Customer> {
    return this.http.post<Customer>(`${API_BASE}/customers`, customer);
  }

  updateCustomer(id: number, customer: CustomerInput): Observable<Customer> {
    return this.http.put<Customer>(`${API_BASE}/customers/${id}`, customer);
  }

  deleteCustomer(id: number): Observable<void> {
    return this.http.delete<void>(`${API_BASE}/customers/${id}`);
  }
}
