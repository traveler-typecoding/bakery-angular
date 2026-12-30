import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

import { AuthService } from '../auth/auth.service';

interface MenuLink {
  path: string;
  label: string;
  /** Read permission resource; links without one are for super admins only. */
  resource?: string;
}

interface Menu {
  id: string;
  label: string;
  links: MenuLink[];
}

/** The top bar's dropdown menus, in order. */
const MENUS: Menu[] = [
  {
    id: 'authentication',
    label: 'Authentication',
    links: [
      { path: '/admin/users', label: 'Users' },
      { path: '/admin/roles', label: 'Roles' },
    ],
  },
  {
    id: 'organization',
    label: 'Organization',
    links: [
      { path: '/outlets', label: 'Outlets', resource: 'outlets' },
      { path: '/positions', label: 'Positions', resource: 'positions' },
    ],
  },
  {
    id: 'inventory',
    label: 'Inventory',
    links: [
      { path: '/items', label: 'Items', resource: 'items' },
      { path: '/item-categories', label: 'Item categories', resource: 'item_categories' },
      { path: '/units', label: 'Units', resource: 'units' },
      { path: '/suppliers', label: 'Suppliers', resource: 'suppliers' },
    ],
  },
  {
    id: 'sales',
    label: 'Sales',
    links: [{ path: '/customers', label: 'Customers', resource: 'customers' }],
  },
];

/**
 * Top bar (brand, navigation, account) around every page for logged-in users.
 * Each menu shows only the links the user may open; a menu without any is
 * hidden. One menu is open at a time; Escape or a click elsewhere closes it.
 */
@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './shell.html',
  styleUrl: './shell.scss',
  host: {
    '(document:click)': 'closeOutside($event)',
    '(document:keydown.escape)': 'openMenu.set(null)',
  },
})
export class Shell {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly user = this.auth.user;
  protected readonly menus = computed(() =>
    MENUS.map((menu) => ({
      ...menu,
      links: menu.links.filter((link) =>
        link.resource ? this.auth.can(link.resource, 'read') : this.auth.isSuperAdmin(),
      ),
    })).filter((menu) => menu.links.length > 0),
  );
  /** id of the open menu, or null. */
  protected readonly openMenu = signal<string | null>(null);
  protected readonly loggingOut = signal(false);

  protected toggle(id: string): void {
    this.openMenu.update((open) => (open === id ? null : id));
  }

  protected closeOutside(event: Event): void {
    if (!(event.target as Element | null)?.closest?.('.menu')) {
      this.openMenu.set(null);
    }
  }

  protected logout(): void {
    this.loggingOut.set(true);
    this.auth.logout().subscribe(() => void this.router.navigateByUrl('/login'));
  }
}
