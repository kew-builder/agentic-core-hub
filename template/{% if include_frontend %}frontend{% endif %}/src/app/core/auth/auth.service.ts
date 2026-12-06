import { Injectable, computed, signal } from '@angular/core';

const storageKey = 'access_token';

/**
 * Holds the access token (a JWT from your identity provider) for this browser tab.
 *
 * The API only validates tokens; it never issues them. To go live, replace signIn()
 * callers with your provider's sign-in flow (OIDC authorization code + PKCE, e.g.
 * Entra ID or Keycloak) and keep this service as the single place the token lives.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly _token = signal<string | null>(read());
  readonly token = this._token.asReadonly();
  readonly isSignedIn = computed(() => this._token() !== null);

  signIn(token: string): void {
    write(token);
    this._token.set(token);
  }

  signOut(): void {
    write(null);
    this._token.set(null);
  }
}

// sessionStorage: survives reloads, dies with the tab, not shared across tabs.
// Storage can throw (privacy modes), so treat it as best-effort.
function read(): string | null {
  try {
    return sessionStorage.getItem(storageKey);
  } catch {
    return null;
  }
}

function write(token: string | null): void {
  try {
    if (token === null) sessionStorage.removeItem(storageKey);
    else sessionStorage.setItem(storageKey, token);
  } catch {
    // Token still lives in memory for this page.
  }
}
