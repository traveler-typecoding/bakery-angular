import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';

import { API_BASE } from '../../core/api';
import {
  NewAssignment,
  NewUser,
  Override,
  Permission,
  Role,
  UserAccess,
  UserSummary,
  UserUpdate,
} from './access.models';

const BASE = `${API_BASE}/admin`;

/**
 * Calls the super admin API. Lists and codes go to the backend as they are;
 * the PUT calls replace the whole list on the server.
 */
@Injectable({ providedIn: 'root' })
export class AccessService {
  private readonly http = inject(HttpClient);

  permissions(): Observable<Permission[]> {
    return this.http
      .get<{ permissions: Permission[] }>(`${BASE}/permissions`)
      .pipe(map((r) => r.permissions));
  }

  roles(): Observable<Role[]> {
    return this.http.get<{ roles: Role[] }>(`${BASE}/roles`).pipe(map((r) => r.roles));
  }

  role(id: number): Observable<Role> {
    return this.http.get<Role>(`${BASE}/roles/${id}`);
  }

  createRole(code: string, name: string): Observable<Role> {
    return this.http.post<Role>(`${BASE}/roles`, { code, name });
  }

  renameRole(id: number, name: string): Observable<Role> {
    return this.http.put<Role>(`${BASE}/roles/${id}`, { name });
  }

  setRolePermissions(id: number, permissions: string[]): Observable<Role> {
    return this.http.put<Role>(`${BASE}/roles/${id}/permissions`, { permissions });
  }

  deleteRole(id: number): Observable<void> {
    return this.http.delete<void>(`${BASE}/roles/${id}`);
  }

  users(): Observable<UserSummary[]> {
    return this.http.get<{ users: UserSummary[] }>(`${BASE}/users`).pipe(map((r) => r.users));
  }

  user(id: number): Observable<UserAccess> {
    return this.http.get<UserAccess>(`${BASE}/users/${id}`);
  }

  createUser(user: NewUser): Observable<UserAccess> {
    return this.http.post<UserAccess>(`${BASE}/users`, user);
  }

  updateUser(id: number, update: UserUpdate): Observable<UserAccess> {
    return this.http.put<UserAccess>(`${BASE}/users/${id}`, update);
  }

  /** Sets a new password; the user is logged out on every device. */
  setPassword(id: number, password: string): Observable<void> {
    return this.http.put<void>(`${BASE}/users/${id}/password`, { password });
  }

  setUserRoles(id: number, roles: string[]): Observable<UserAccess> {
    return this.http.put<UserAccess>(`${BASE}/users/${id}/roles`, { roles });
  }

  setUserOverrides(id: number, overrides: Override[]): Observable<UserAccess> {
    return this.http.put<UserAccess>(`${BASE}/users/${id}/permissions`, { overrides });
  }

  /** Gives the user a job; a main job replaces the current main job from its start date. */
  addAssignment(id: number, assignment: NewAssignment): Observable<UserAccess> {
    return this.http.post<UserAccess>(`${BASE}/users/${id}/assignments`, assignment);
  }

  /**
   * Ends a job: validTo (YYYY-MM-DD) is the first day without it. Ending a
   * job on its start date removes it.
   */
  endAssignment(id: number, assignmentId: number, validTo: string): Observable<UserAccess> {
    return this.http.put<UserAccess>(`${BASE}/users/${id}/assignments/${assignmentId}/end`, {
      valid_to: validTo,
    });
  }
}
