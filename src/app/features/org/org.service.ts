import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';

import { API_BASE } from '../../core/api';
import {
  NewOutlet,
  NewPosition,
  Outlet,
  OutletUpdate,
  Position,
  PositionUpdate,
} from './org.models';

/** Calls /outlets and /positions. Each call needs its own permission, e.g. outlets.read. */
@Injectable({ providedIn: 'root' })
export class OrgService {
  private readonly http = inject(HttpClient);

  outlets(): Observable<Outlet[]> {
    return this.http.get<{ outlets: Outlet[] }>(`${API_BASE}/outlets`).pipe(map((r) => r.outlets));
  }

  outlet(id: number): Observable<Outlet> {
    return this.http.get<Outlet>(`${API_BASE}/outlets/${id}`);
  }

  createOutlet(outlet: NewOutlet): Observable<Outlet> {
    return this.http.post<Outlet>(`${API_BASE}/outlets`, outlet);
  }

  updateOutlet(id: number, update: OutletUpdate): Observable<Outlet> {
    return this.http.put<Outlet>(`${API_BASE}/outlets/${id}`, update);
  }

  deleteOutlet(id: number): Observable<void> {
    return this.http.delete<void>(`${API_BASE}/outlets/${id}`);
  }

  positions(): Observable<Position[]> {
    return this.http
      .get<{ positions: Position[] }>(`${API_BASE}/positions`)
      .pipe(map((r) => r.positions));
  }

  position(id: number): Observable<Position> {
    return this.http.get<Position>(`${API_BASE}/positions/${id}`);
  }

  createPosition(position: NewPosition): Observable<Position> {
    return this.http.post<Position>(`${API_BASE}/positions`, position);
  }

  updatePosition(id: number, update: PositionUpdate): Observable<Position> {
    return this.http.put<Position>(`${API_BASE}/positions/${id}`, update);
  }

  deletePosition(id: number): Observable<void> {
    return this.http.delete<void>(`${API_BASE}/positions/${id}`);
  }
}
