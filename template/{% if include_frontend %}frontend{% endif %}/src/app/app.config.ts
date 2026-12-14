import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import {
  ApplicationConfig,
  ErrorHandler,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { routes } from './app.routes';
import { provideApiConfiguration } from './core/api/generated/api-configuration';
import { authInterceptor } from './core/auth/auth.interceptor';
import { AuthService } from './core/auth/auth.service';
import { errorInterceptor } from './core/errors/error.interceptor';
import { GlobalErrorHandler } from './core/errors/global-error-handler';

export const appConfig: ApplicationConfig = {
  providers: [
    // Do not remove: without it, errors in promises and event listeners never reach ErrorHandler.
    provideBrowserGlobalErrorListeners(),
    { provide: ErrorHandler, useClass: GlobalErrorHandler },
    provideRouter(routes, withComponentInputBinding()),
    // Order matters: errorInterceptor is outermost, so it only sees a 401 after
    // authInterceptor's refresh-and-retry has failed.
    provideHttpClient(withFetch(), withInterceptors([errorInterceptor, authInterceptor])),
    // A reload loses the in-memory access token: get a new one from the refresh cookie
    // before the first route guard runs.
    provideAppInitializer(() => inject(AuthService).restoreSession()),
    // Same origin: /api is proxied by `ng serve` (proxy.conf.json) and by nginx in Docker.
    provideApiConfiguration(''),
  ],
};
