import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { OidcSecurityService } from 'angular-auth-oidc-client';
import { of } from 'rxjs';
import { toOidcConfig } from './auth.config';
import { AuthService } from './auth.service';

describe('auth', () => {
  it('uses code flow with PKCE and sends the token to our API only', () => {
    const config = toOidcConfig(
      { authority: 'http://localhost:8081/realms/acme', clientId: 'acme-web' },
      'http://localhost:4200',
    );

    expect(config).toMatchObject({
      authority: 'http://localhost:8081/realms/acme',
      clientId: 'acme-web',
      responseType: 'code',
      redirectUrl: 'http://localhost:4200',
      useRefreshToken: true,
      secureRoutes: ['/api/'],
    });
  });

  describe('AuthService', () => {
    const authenticated = signal({ isAuthenticated: false, allConfigsAuthenticated: [] });
    const userData = signal<{ userData: unknown; allUserData: [] }>({
      userData: null,
      allUserData: [],
    });
    const oidc = { authenticated, userData, authorize: vi.fn(), logoff: vi.fn(() => of(null)) };
    let auth: AuthService;

    beforeEach(() => {
      TestBed.configureTestingModule({
        providers: [{ provide: OidcSecurityService, useValue: oidc }],
      });
      auth = TestBed.inject(AuthService);
    });

    it('reflects the identity provider session', () => {
      expect(auth.isSignedIn()).toBe(false);
      expect(auth.userName()).toBeNull();

      authenticated.set({ isAuthenticated: true, allConfigsAuthenticated: [] });
      userData.set({ userData: { preferred_username: 'alice' }, allUserData: [] });

      expect(auth.isSignedIn()).toBe(true);
      expect(auth.userName()).toBe('alice');
    });

    it('signs in and out through the identity provider', () => {
      auth.signIn();
      auth.signOut();

      expect(oidc.authorize).toHaveBeenCalled();
      expect(oidc.logoff).toHaveBeenCalled();
    });
  });
});
