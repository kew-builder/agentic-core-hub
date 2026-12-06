import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import { ApplicationConfig, ErrorHandler, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { routes } from './app.routes';
import { provideApiConfiguration } from './core/api/generated/api-configuration';
import { authInterceptor } from './core/auth/auth.interceptor';
import { errorInterceptor } from './core/errors/error.interceptor';
import { GlobalErrorHandler } from './core/errors/global-error-handler';

export const appConfig: ApplicationConfig = {
  providers: [
    // Do not remove: without it, errors in promises and event listeners never reach ErrorHandler.
    provideBrowserGlobalErrorListeners(),
    { provide: ErrorHandler, useClass: GlobalErrorHandler },
    provideRouter(routes, withComponentInputBinding()),
    // Order matters: auth adds the token, then errors are converted to ApiError.
    provideHttpClient(withFetch(), withInterceptors([authInterceptor, errorInterceptor])),
    // Same origin: /api is proxied by `ng serve` (proxy.conf.json) and by nginx in Docker.
    provideApiConfiguration(''),
  ],
};
