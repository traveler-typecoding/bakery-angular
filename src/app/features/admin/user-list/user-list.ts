import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';

import { apiErrorMessage } from '../../../core/api-error';
import { UserSummary } from '../access.models';
import { AccessService } from '../access.service';

/** /admin/users: every user with their groups, filterable by name. */
@Component({
  selector: 'app-user-list',
  imports: [RouterLink],
  templateUrl: './user-list.html',
  styleUrl: './user-list.scss',
})
export class UserList implements OnInit {
  private readonly access = inject(AccessService);

  protected readonly users = signal<UserSummary[] | null>(null);
  /** Group code -> name, to show names instead of codes. */
  private readonly roleNames = signal(new Map<string, string>());
  protected readonly loadError = signal<string | null>(null);
  protected readonly query = signal('');

  protected readonly filtered = computed(() => {
    const q = this.query().trim().toLowerCase();
    const list = this.users() ?? [];
    return q
      ? list.filter(
          (u) => u.username.toLowerCase().includes(q) || u.full_name.toLowerCase().includes(q),
        )
      : list;
  });

  ngOnInit(): void {
    forkJoin({ users: this.access.users(), roles: this.access.roles() }).subscribe({
      next: ({ users, roles }) => {
        this.roleNames.set(new Map(roles.map((r) => [r.code, r.name])));
        this.users.set(users);
      },
      error: (err: unknown) => this.loadError.set(apiErrorMessage(err)),
    });
  }

  protected roleName(code: string): string {
    return this.roleNames().get(code) ?? code;
  }
}
