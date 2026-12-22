import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { AccessService } from './access.service';

describe('AccessService', () => {
  let access: AccessService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    access = TestBed.inject(AccessService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('unwraps list responses', () => {
    let codes: string[] = [];
    access.roles().subscribe((roles) => (codes = roles.map((r) => r.code)));
    http.expectOne('/api/v1/admin/roles').flush({ roles: [{ code: 'staff' }], request_id: 'x' });
    expect(codes).toEqual(['staff']);
  });

  it('sends the bodies the backend expects', () => {
    const calls: [() => void, string, string, unknown][] = [
      [
        () => access.createRole('staff', 'Staff').subscribe(),
        'POST',
        '/api/v1/admin/roles',
        { code: 'staff', name: 'Staff' },
      ],
      [
        () => access.renameRole(2, 'Store Staff').subscribe(),
        'PUT',
        '/api/v1/admin/roles/2',
        { name: 'Store Staff' },
      ],
      [
        () => access.setRolePermissions(2, ['outlets.read']).subscribe(),
        'PUT',
        '/api/v1/admin/roles/2/permissions',
        { permissions: ['outlets.read'] },
      ],
      [() => access.deleteRole(2).subscribe(), 'DELETE', '/api/v1/admin/roles/2', null],
      [
        () => access.setUserRoles(7, []).subscribe(),
        'PUT',
        '/api/v1/admin/users/7/roles',
        { roles: [] },
      ],
      [
        () =>
          access
            .setUserOverrides(7, [{ permission: 'outlets.create', effect: 'allow' }])
            .subscribe(),
        'PUT',
        '/api/v1/admin/users/7/permissions',
        { overrides: [{ permission: 'outlets.create', effect: 'allow' }] },
      ],
    ];
    for (const [run, method, url, body] of calls) {
      run();
      const req = http.expectOne(url);
      expect(req.request.method).toBe(method);
      expect(req.request.body).toEqual(body);
      req.flush({});
    }
  });
});
