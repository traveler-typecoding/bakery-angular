import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { AuthService } from '../../../core/auth/auth.service';
import { PositionList } from './position-list';

describe('PositionList', () => {
  let fixture: ComponentFixture<PositionList>;
  let http: HttpTestingController;
  let el: HTMLElement;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [PositionList],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: { can: () => true } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(PositionList);
    el = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
    http.expectOne('/api/v1/positions').flush({
      positions: [{ id: 1, code: 'baker', name: 'Baker', is_active: false }],
    });
    await settle();
  });

  afterEach(() => http.verify());

  async function settle(): Promise<void> {
    fixture.detectChanges();
    await fixture.whenStable();
  }

  it('lists positions with their status', () => {
    expect(el.querySelector('tbody a')!.getAttribute('href')).toBe('/positions/1');
    expect(el.querySelector('tbody .badge')!.textContent).toBe('Inactive');
  });

  it('adds a position with a suggested code', async () => {
    const name = el.querySelector<HTMLInputElement>('#position-name')!;
    name.value = 'Store Manager';
    name.dispatchEvent(new Event('input'));
    await settle();
    expect(el.querySelector<HTMLInputElement>('#position-code')!.value).toBe('store_manager');

    const event = new Event('submit', { cancelable: true });
    el.querySelector('form')!.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
    const req = http.expectOne('/api/v1/positions');
    expect(req.request.body).toEqual({ code: 'store_manager', name: 'Store Manager' });
    req.flush({ id: 2, code: 'store_manager', name: 'Store Manager', is_active: true });
    await settle();
    expect(el.querySelectorAll('tbody tr').length).toBe(2);
  });

  it('sends nothing while the form is invalid', async () => {
    el.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await settle();
    expect(el.textContent).toContain('Name is required');
    http.expectNone('/api/v1/positions');
  });
});
