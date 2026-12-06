import { Provider, signal } from '@angular/core';
import { AuthService } from '../app/core/auth/auth.service';

/** Test double for AuthService: the identity provider is outside the process. */
export class FakeAuth {
  readonly isSignedIn = signal(true);
  readonly userName = signal<string | null>('alice');
  readonly signIn = vi.fn();
  readonly signOut = vi.fn();
}

export function provideFakeAuth(auth = new FakeAuth()): Provider {
  return { provide: AuthService, useValue: auth };
}
