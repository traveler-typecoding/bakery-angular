import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { AuthService } from '../../../core/auth/auth.service';
import { Unit } from '../inventory.models';
import { UnitDetail } from './unit-detail';

const kg: Unit = {
  id: 1,
  code: 'kg',
  name: 'Kilogram',
  dimension: 'mass',
  to_base: '1000.000000',
  is_active: true,
  item_count: 0,
};

describe('UnitDetail', () => {
  let fixture: ComponentFixture<UnitDetail>;
  let http: HttpTestingController;
  let el: HTMLElement;

  async function setup(permissions: string[], unit: Unit): Promise<void> {
    TestBed.configureTestingModule({
      imports: [UnitDetail],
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
    fixture = TestBed.createComponent(UnitDetail);
    fixture.componentRef.setInput('id', '1');
    el = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
    http.expectOne('/api/v1/units/1').flush(unit);
    await settle();
  }

  afterEach(() => http.verify());

  async function settle(): Promise<void> {
    fixture.detectChanges();
    await fixture.whenStable();
  }

  function input(selector: string): HTMLInputElement {
    return el.querySelector<HTMLInputElement>(selector)!;
  }

  it('shows to_base without trailing zeros and is read-only without units.update', async () => {
    await setup(['units.read'], kg);
    expect(input('#unit-to-base').value).toBe('1000');
    expect(input('#unit-name').disabled).toBe(true);
    expect(el.textContent).toContain('1 kg = 1000 g');
    expect(el.textContent).not.toContain('Save unit');
  });

  it('locks dimension and conversion once items use the unit, but still saves them', async () => {
    await setup(['units.read', 'units.update'], { ...kg, item_count: 2 });
    expect(el.textContent).toContain('2 items count stock in this unit');
    expect(el.querySelector<HTMLSelectElement>('#unit-dimension')!.disabled).toBe(true);
    expect(input('#unit-to-base').disabled).toBe(true);
    expect(input('#unit-name').disabled).toBe(false);

    input('#unit-name').value = 'Kilo';
    input('#unit-name').dispatchEvent(new Event('input'));
    await settle();
    el.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));

    const req = http.expectOne('/api/v1/units/1');
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({
      code: 'kg',
      name: 'Kilo',
      dimension: 'mass',
      to_base: '1000',
      is_active: true,
    });
    req.flush({ ...kg, name: 'Kilo', item_count: 2 });
    await settle();
    expect(el.textContent).toContain('Unit saved.');
  });

  it('lets an unused unit change its conversion', async () => {
    await setup(['units.read', 'units.update'], kg);
    expect(input('#unit-to-base').disabled).toBe(false);
    expect(el.querySelector<HTMLSelectElement>('#unit-dimension')!.disabled).toBe(false);
  });
});
