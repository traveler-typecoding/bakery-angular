import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';

import { AuthService } from '../auth/auth.service';
import { Shell } from './shell';

describe('Shell', () => {
  let fixture: ComponentFixture<Shell>;
  let el: HTMLElement;

  async function setup(permissions: string[], superAdmin = false): Promise<void> {
    TestBed.configureTestingModule({
      imports: [Shell],
      providers: [
        // Clicking a menu link navigates; any URL matches an empty page.
        provideRouter([{ path: '**', children: [] }]),
        {
          provide: AuthService,
          useValue: {
            user: signal({ full_name: 'Hans' }),
            isSuperAdmin: signal(superAdmin),
            can: (r: string, a: string) => superAdmin || permissions.includes(`${r}.${a}`),
            logout: () => of(undefined),
          },
        },
      ],
    });
    fixture = TestBed.createComponent(Shell);
    el = fixture.nativeElement as HTMLElement;
    await settle();
  }

  async function settle(): Promise<void> {
    fixture.detectChanges();
    await fixture.whenStable();
  }

  function menuLabels(): string[] {
    return [...el.querySelectorAll('.menu-button')].map((b) =>
      b.textContent!.replace('▾', '').trim(),
    );
  }

  function button(label: string): HTMLButtonElement {
    return [...el.querySelectorAll<HTMLButtonElement>('.menu-button')].find((b) =>
      b.textContent!.includes(label),
    )!;
  }

  function list(id: string): HTMLElement {
    return el.querySelector<HTMLElement>(`#${id}-menu`)!;
  }

  function links(id: string): (string | undefined)[] {
    return [...list(id).querySelectorAll('a')].map((a) => a.textContent?.trim());
  }

  it('shows Authentication, Organization, Inventory and Sales, in that order, to a super admin', async () => {
    await setup([], true);
    expect(menuLabels()).toEqual(['Authentication', 'Organization', 'Inventory', 'Sales']);
    expect(links('authentication')).toEqual(['Users', 'Roles']);
    expect(links('organization')).toEqual(['Outlets', 'Positions']);
    expect(links('inventory')).toEqual(['Items', 'Item categories', 'Units', 'Suppliers']);
    expect(links('sales')).toEqual(['Customers']);
    expect(list('authentication').querySelector('a')!.getAttribute('href')).toBe('/admin/users');
  });

  it('shows only the menus and links the user may read', async () => {
    await setup(['outlets.read', 'items.read', 'units.read']);
    expect(menuLabels()).toEqual(['Organization', 'Inventory']);
    expect(list('sales')).toBeNull();
    expect(links('organization')).toEqual(['Outlets']);
    expect(links('inventory')).toEqual(['Items', 'Units']);
  });

  it('has no menus without any permission', async () => {
    await setup([]);
    expect(menuLabels()).toEqual([]);
    expect(el.textContent).toContain('Home');
  });

  it('opens one menu at a time', async () => {
    await setup([], true);
    expect(list('organization').hidden).toBe(true);
    button('Organization').click();
    await settle();
    expect(list('organization').hidden).toBe(false);
    expect(button('Organization').getAttribute('aria-expanded')).toBe('true');

    button('Inventory').click();
    await settle();
    expect(list('organization').hidden).toBe(true);
    expect(list('inventory').hidden).toBe(false);

    button('Inventory').click();
    await settle();
    expect(list('inventory').hidden).toBe(true);
  });

  it('closes on Escape, on a click outside and after choosing a page', async () => {
    await setup(['items.read', 'suppliers.read']);
    button('Inventory').click();
    await settle();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await settle();
    expect(list('inventory').hidden).toBe(true);

    button('Inventory').click();
    await settle();
    el.querySelector<HTMLElement>('.content')!.click();
    await settle();
    expect(list('inventory').hidden).toBe(true);

    button('Inventory').click();
    await settle();
    list('inventory').querySelector('a')!.click();
    await settle();
    expect(list('inventory').hidden).toBe(true);
  });
});
