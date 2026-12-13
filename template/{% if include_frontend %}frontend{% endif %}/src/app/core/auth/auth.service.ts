import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { dataOf } from '../api/api-response';
import { Api } from '../api/generated/api';
import { login, logout, refreshToken } from '../api/generated/functions';
import { AuthTokenDto } from '../api/generated/models/auth-token-dto';

/** Requests to these URLs never carry the access token and never trigger a refresh. */
export const authApiPrefix = '/api/v1/auth/';

/**
 * Sign-in against our own API (POST /api/v1/auth/login).
 *
 * - Access token: kept in memory only (this signal). Never put it in localStorage or
 *   sessionStorage: any injected script could read it there.
 * - Refresh token: an HttpOnly cookie the browser sends to /api/v1/auth only. Page scripts
 *   cannot read it; a page reload gets a new access token from it (restoreSession).
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly api = inject(Api);
  private readonly router = inject(Router);
  private readonly session = signal<AuthTokenDto | null>(null);
  private refreshing: Promise<string | null> | null = null;

  readonly isSignedIn = computed(() => this.session() !== null);
  readonly userName = computed(() => this.session()?.user.userName ?? null);
  readonly role = computed(() => this.session()?.user.role ?? null);

  accessToken(): string | null {
    return this.session()?.accessToken ?? null;
  }

  /** Throws ApiError on failure (401 wrong credentials or locked, 429 too many attempts). */
  async login(userName: string, password: string): Promise<void> {
    this.session.set(await this.api.invoke(login, { body: { userName, password } }).then(dataOf));
  }

  /**
   * Swaps the refresh cookie for a new access token; null when the session is over.
   * Calls made while one is running share it: the server rotates the cookie on every
   * refresh and treats a second use of the old one as theft.
   */
  refresh(): Promise<string | null> {
    this.refreshing ??= this.api
      .invoke(refreshToken)
      .then(dataOf)
      .then(
        (token) => {
          this.session.set(token);
          return token.accessToken;
        },
        () => {
          this.session.set(null);
          return null;
        },
      )
      .finally(() => (this.refreshing = null));
    return this.refreshing;
  }

  /** Runs once at startup (app.config.ts). Resolves either way: signed out is a normal state. */
  async restoreSession(): Promise<void> {
    await this.refresh();
  }

  /** The session is over (e.g. a 401 the refresh could not fix): go to the login page. */
  signIn(): void {
    this.session.set(null);
    const returnUrl = this.router.url;
    void this.router.navigate(['/login'], {
      queryParams: returnUrl.startsWith('/login') ? {} : { returnUrl },
    });
  }

  async signOut(): Promise<void> {
    try {
      await this.api.invoke(logout);
    } finally {
      this.session.set(null);
      await this.router.navigate(['/login']);
    }
  }
}
