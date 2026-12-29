import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { AuthService } from '../../../core/auth/auth.service';
import { Outlet } from '../org.models';
import { OutletList } from './outlet-list';

const jakarta: Outlet = {
  id: 1,
  code: 'JKT-01',
  name: 'Jakarta Central',
  address: 'Jl. Thamrin 1',
  is_active: true,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
};

describe('OutletList', () => {
  let fixture: ComponentFixture<OutletList>;
  let http: HttpTestingController;
  let el: HTMLElement;

  async function setup(permissions: string[]): Promise<void> {
    TestBed.configureTestingModule({
      imports: [OutletList],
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
    fixture = TestBed.createComponent(OutletList);
    el = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
    http.expectOne('/api/v1/outlets').flush({ outlets: [jakarta] });
    await settle();
  }

  afterEach(() => http.verify());

  async function settle(): Promise<void> {
    fixture.detectChanges();
    await fixture.whenStable();
  }

  function type(selector: string, value: string): void {
    const input = el.querySelector<HTMLInputElement>(selector)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
  }

  it('lists outlets; the name links to the detail page', async () => {
    await setup(['outlets.read']);
    const link = el.querySelector<HTMLAnchorElement>('tbody a')!;
    expect(link.textContent).toBe('Jakarta Central');
    expect(link.getAttribute('href')).toBe('/outlets/1');
    expect(el.textContent).toContain('JKT-01');
  });

  it('hides the form without outlets.create', async () => {
    await setup(['outlets.read']);
    expect(el.querySelector('form')).toBeNull();
  });

  it('adds an outlet with a suggested, upper-case code', async () => {
    await setup(['outlets.read', 'outlets.create']);
    type('#outlet-name', 'Bandung Braga');
    await settle();
    expect(el.querySelector<HTMLInputElement>('#outlet-code')!.value).toBe('BANDUNG-BRAGA');
    type('#outlet-code', 'bdg-01');
    type('#outlet-address', '  Jl. Braga 1 ');
    await settle();

    const event = new Event('submit', { cancelable: true });
    el.querySelector('form')!.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);

    const req = http.expectOne('/api/v1/outlets');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      code: 'BDG-01',
      name: 'Bandung Braga',
      address: 'Jl. Braga 1',
    });
    req.flush({ ...jakarta, id: 2, code: 'BDG-01', name: 'Bandung Braga' });
    await settle();

    expect([...el.querySelectorAll('tbody a')].map((a) => a.textContent)).toEqual([
      'Bandung Braga',
      'Jakarta Central',
    ]);
    expect(el.textContent).toContain('Outlet Bandung Braga added.');
    expect(el.querySelector<HTMLInputElement>('#outlet-name')!.value).toBe('');
  });

  it('shows the backend error, e.g. a taken code', async () => {
    await setup(['outlets.read', 'outlets.create']);
    type('#outlet-name', 'Jakarta');
    type('#outlet-code', 'JKT-01');
    await settle();
    el.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    http
      .expectOne('/api/v1/outlets')
      .flush(
        { error: 'an outlet with code "JKT-01" already exists', request_id: 'x' },
        { status: 409, statusText: 'Conflict' },
      );
    await settle();
    expect(el.textContent).toContain('An outlet with code "JKT-01" already exists.');
  });
});
