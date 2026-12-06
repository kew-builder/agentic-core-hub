import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import { ApplicationConfig, ErrorHandler, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { routes } from './app.routes';
import { provideApiConfiguration } from './core/api/generated/api-configuration';
import { authInterceptor } from 'angular-auth-oidc-client';
import { provideAppAuth } from './core/auth/auth.config';
import { errorInterceptor } from './core/errors/error.interceptor';
import { GlobalErrorHandler } from './core/errors/global-error-handler';

export const appConfig: ApplicationConfig = {
  providers: [
    // Do not remove: without it, errors in promises and event listeners never reach ErrorHandler.
    provideBrowserGlobalErrorListeners(),
    { provide: ErrorHandler, useClass: GlobalErrorHandler },
    provideRouter(routes, withComponentInputBinding()),
    // Order matters: auth adds the token (to /api/ only), then errors become ApiError.
    provideHttpClient(withFetch(), withInterceptors([authInterceptor(), errorInterceptor])),
    provideAppAuth(),
    // Same origin: /api is proxied by `ng serve` (proxy.conf.json) and by nginx in Docker.
    provideApiConfiguration(''),
  ],
};
