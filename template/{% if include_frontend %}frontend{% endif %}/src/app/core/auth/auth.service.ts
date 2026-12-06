import { Injectable, computed, inject } from '@angular/core';
import { OidcSecurityService } from 'angular-auth-oidc-client';

/**
 * The app's view of the signed-in user. Sign-in is done by the identity provider
 * (Keycloak locally) with authorization code + PKCE; the API only validates the token.
 * Tokens live in sessionStorage (library default): never move them to localStorage.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly oidc = inject(OidcSecurityService);

  readonly isSignedIn = computed(() => this.oidc.authenticated().isAuthenticated);
  readonly userName = computed(() => {
    const claims = this.oidc.userData().userData as { preferred_username?: string } | null;
    return claims?.preferred_username ?? null;
  });

  /** Redirects to the identity provider's login page. */
  signIn(): void {
    this.oidc.authorize();
  }

  /** Ends the session at the identity provider too, then returns to the app. */
  signOut(): void {
    this.oidc.logoff().subscribe();
  }
}
