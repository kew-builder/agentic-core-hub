import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';

/** Signed-out users go to /login and come back here after signing in. */
export const authGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  return (
    auth.isSignedIn() || router.createUrlTree(['/login'], { queryParams: { returnUrl: state.url } })
  );
};

/** Only same-app paths: `?returnUrl=https://evil.example` must not redirect off-site. */
export function safeReturnUrl(value: string | null | undefined): string {
  return value?.startsWith('/') && !value.startsWith('//') && !value.startsWith('/\\')
    ? value
    : '/';
}
