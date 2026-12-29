import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';

import { AuthService } from '../../../core/auth/auth.service';
import { Outlet } from '../org.models';
import { OutletDetail } from './outlet-detail';

const jakarta: Outlet = {
  id: 1,
  code: 'JKT-01',
  name: 'Jakarta Central',
  address: 'Jl. Thamrin 1',
  is_active: true,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
};

describe('OutletDetail', () => {
  let fixture: ComponentFixture<OutletDetail>;
  let http: HttpTestingController;
  let el: HTMLElement;

  async function setup(permissions: string[]): Promise<void> {
    TestBed.configureTestingModule({
      imports: [OutletDetail],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: AuthService,
          useValue: { can: (r: string, a: string) => permissions.includes(`${r}.${a}`) },
        },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(OutletDetail);
    fixture.componentRef.setInput('id', '1');
    el = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
    http.expectOne('/api/v1/outlets/1').flush(jakarta);
    await settle();
  }

  afterEach(() => http.verify());

  async function settle(): Promise<void> {
    fixture.detectChanges();
    await fixture.whenStable();
  }

  function button(text: string): HTMLButtonElement | undefined {
    return [...el.querySelectorAll('button')].find((b) => b.textContent?.trim() === text);
  }

  it('is read-only without outlets.update and outlets.delete', async () => {
    await setup(['outlets.read']);
    expect(el.querySelector<HTMLInputElement>('#outlet-name')!.disabled).toBe(true);
    expect(el.querySelector<HTMLInputElement>('#outlet-name')!.value).toBe('Jakarta Central');
    expect(button('Save outlet')).toBeUndefined();
    expect(button('Delete outlet')).toBeUndefined();
  });

  it('saves changes, including deactivating', async () => {
    await setup(['outlets.read', 'outlets.update']);
    const name = el.querySelector<HTMLInputElement>('#outlet-name')!;
    name.value = 'Jakarta Thamrin';
    name.dispatchEvent(new Event('input'));
    el.querySelector<HTMLInputElement>('input[type="checkbox"]')!.click();
    await settle();

    const event = new Event('submit', { cancelable: true });
    el.querySelector('form')!.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);

    const req = http.expectOne('/api/v1/outlets/1');
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({
      code: 'JKT-01',
      name: 'Jakarta Thamrin',
      address: 'Jl. Thamrin 1',
      is_active: false,
    });
    req.flush({ ...jakarta, name: 'Jakarta Thamrin', is_active: false });
    await settle();
    expect(el.querySelector('h1')!.textContent).toBe('Jakarta Thamrin');
    expect(el.textContent).toContain('Outlet saved.');
    expect(el.textContent).toContain('Inactive');
  });

  it('shows why an outlet in use can’t be deleted', async () => {
    await setup(['outlets.read', 'outlets.delete']);
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    button('Delete outlet')!.click();
    http.expectOne('/api/v1/outlets/1').flush(
      {
        error: 'the outlet is still used by employees or other records; make it inactive instead',
      },
      { status: 409, statusText: 'Conflict' },
    );
    await settle();
    expect(el.textContent).toContain('make it inactive instead.');
  });

  it('goes back to the list after deleting', async () => {
    await setup(['outlets.read', 'outlets.delete']);
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    button('Delete outlet')!.click();
    const req = http.expectOne('/api/v1/outlets/1');
    expect(req.request.method).toBe('DELETE');
    req.flush(null, { status: 204, statusText: 'No Content' });
    expect(navigate).toHaveBeenCalledWith('/outlets');
  });
});
