import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { NotificationService } from '../notifications/notification.service';
import { ApiError } from './api-error';

/**
 * The one place for error handling that every page shares:
 * 401 → sign out + login page, 403 → "no permission", 0/5xx → toast with traceId.
 * Everything else (400 field errors, 404, 409) belongs to the calling component.
 *
 * Always rethrows (as ApiError). Never swallow with EMPTY/of(null): the caller would
 * never leave its loading state and the user would stare at a spinner.
 */
export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const router = inject(Router);
  const auth = inject(AuthService);
  const notifications = inject(NotificationService);

  return next(req).pipe(
    catchError((e: unknown) => {
      if (!(e instanceof HttpErrorResponse)) return throwError(() => e);
      const error = ApiError.fromHttp(e);

      if (error.status === 401) {
        auth.signOut();
        void router.navigate(['/login'], { queryParams: { returnUrl: router.url } });
      } else if (error.status === 403) {
        notifications.error('You do not have permission to do that.');
      } else if (error.status === 0) {
        notifications.error('Cannot reach the server. Check your connection and try again.');
      } else if (error.status >= 500) {
        notifications.error('Something went wrong on our side. Please try again.', error.traceId);
      }
      return throwError(() => error);
    }),
  );
};
