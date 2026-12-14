import { HttpErrorResponse, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, from, switchMap, throwError } from 'rxjs';
import { AuthService, authApiPrefix } from './auth.service';

/**
 * Adds `Authorization: Bearer` to our own API calls (never to other origins).
 * On 401 it refreshes the access token once and retries; if that fails the 401 goes on to
 * the error interceptor, which sends the user to the login page.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith('/api/') || req.url.startsWith(authApiPrefix)) return next(req);

  const auth = inject(AuthService);
  const withToken = (token: string | null): HttpRequest<unknown> =>
    token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;

  return next(withToken(auth.accessToken())).pipe(
    catchError((e: unknown) => {
      if (!(e instanceof HttpErrorResponse) || e.status !== 401) return throwError(() => e);
      return from(auth.refresh()).pipe(
        switchMap((token) => (token ? next(withToken(token)) : throwError(() => e))),
      );
    }),
  );
};
