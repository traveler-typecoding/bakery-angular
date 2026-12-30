import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { AuthService } from '../../../core/auth/auth.service';
import { Unit } from '../inventory.models';
import { UnitList } from './unit-list';

const kg: Unit = {
  id: 1,
  code: 'kg',
  name: 'Kilogram',
  dimension: 'mass',
  to_base: '1000.000000',
  is_active: true,
  item_count: 3,
};

describe('UnitList', () => {
  let fixture: ComponentFixture<UnitList>;
  let http: HttpTestingController;
  let el: HTMLElement;

  async function setup(permissions: string[]): Promise<void> {
    TestBed.configureTestingModule({
      imports: [UnitList],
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
    fixture = TestBed.createComponent(UnitList);
    el = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
    http.expectOne('/api/v1/units').flush({ units: [kg] });
    await settle();
  }

  afterEach(() => http.verify());

  async function settle(): Promise<void> {
    fixture.detectChanges();
    await fixture.whenStable();
  }

  function type(selector: string, value: string): void {
    const input = el.querySelector<HTMLInputElement | HTMLSelectElement>(selector)!;
    input.value = value;
    input.dispatchEvent(new Event(input instanceof HTMLSelectElement ? 'change' : 'input'));
  }

  it('lists units with their conversion and item count', async () => {
    await setup(['units.read']);
    const link = el.querySelector<HTMLAnchorElement>('tbody a')!;
    expect(link.textContent).toBe('Kilogram');
    expect(link.getAttribute('href')).toBe('/units/1');
    expect(el.textContent).toContain('1 kg = 1000 g');
    expect(el.querySelector('form')).toBeNull();
  });

  it('adds a unit with a lower-case code and shows the conversion while typing', async () => {
    await setup(['units.read', 'units.create']);
    type('#unit-name', 'Liter');
    type('#unit-code', 'L');
    type('#unit-dimension', 'volume');
    type('#unit-to-base', '1000');
    await settle();
    expect(el.querySelector('label[for="unit-to-base"]')!.textContent).toContain('How many ml');
    expect(el.textContent).toContain('1 l = 1000 ml');

    const event = new Event('submit', { cancelable: true });
    el.querySelector('form')!.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);

    const req = http.expectOne('/api/v1/units');
    expect(req.request.body).toEqual({
      code: 'l',
      name: 'Liter',
      dimension: 'volume',
      to_base: '1000',
    });
    req.flush({ ...kg, id: 2, code: 'l', name: 'Liter', dimension: 'volume', item_count: 0 });
    await settle();
    expect([...el.querySelectorAll('tbody a')].map((a) => a.textContent)).toEqual([
      'Kilogram',
      'Liter',
    ]);
    expect(el.textContent).toContain('Unit Liter added.');
  });

  it("doesn't send a zero conversion", async () => {
    await setup(['units.read', 'units.create']);
    type('#unit-name', 'Nothing');
    type('#unit-code', 'x');
    type('#unit-to-base', '0');
    await settle();
    el.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await settle();
    http.expectNone('/api/v1/units');
    expect(el.textContent).toContain('A number greater than 0');
  });
});
