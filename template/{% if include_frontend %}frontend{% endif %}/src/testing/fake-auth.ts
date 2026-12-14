import { Provider, computed, signal } from '@angular/core';
import { AuthService } from '../app/core/auth/auth.service';

/** Test double for AuthService, for components and interceptors that only read the session. */
export class FakeAuth {
  readonly isSignedIn = signal(true);
  readonly userName = signal<string | null>('alice');
  readonly role = signal<string | null>('User');
  readonly token = signal<string | null>('access-1');
  readonly accessToken = computed(() => this.token());
  readonly login = vi.fn(() => Promise.resolve());
  readonly refresh = vi.fn(() => Promise.resolve<string | null>(null));
  readonly restoreSession = vi.fn(() => Promise.resolve());
  readonly signIn = vi.fn();
  readonly signOut = vi.fn(() => Promise.resolve());
}

export function provideFakeAuth(auth = new FakeAuth()): Provider {
  return { provide: AuthService, useValue: auth };
}
