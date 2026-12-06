import { HttpBackend, HttpClient } from '@angular/common/http';
import { EnvironmentProviders } from '@angular/core';
import {
  LogLevel,
  OpenIdConfiguration,
  StsConfigHttpLoader,
  StsConfigLoader,
  provideAuth,
  withAppInitializerAuthCheck,
} from 'angular-auth-oidc-client';
import { map } from 'rxjs';

/**
 * Per-environment settings, served as /auth-config.json (public/auth-config.json locally;
 * replace that file when deploying, no rebuild needed).
 */
export interface AuthSettings {
  /** OIDC issuer, e.g. https://keycloak.example.com/realms/my-app */
  authority: string;
  /** Public client id registered in the identity provider. */
  clientId: string;
}

/** Authorization code + PKCE, refresh tokens, token sent to our own /api/ only. */
export function toOidcConfig(settings: AuthSettings, origin: string): OpenIdConfiguration {
  return {
    authority: settings.authority,
    clientId: settings.clientId,
    redirectUrl: origin,
    postLogoutRedirectUri: origin,
    scope: 'openid profile email',
    responseType: 'code',
    silentRenew: true,
    useRefreshToken: true,
    // Keycloak issues refresh tokens for this client without the offline_access scope.
    disableRefreshTokenOfflineAccessScopeWarning: true,
    secureRoutes: ['/api/'],
    logLevel: LogLevel.Warn,
  };
}

export function provideAppAuth(): EnvironmentProviders {
  return provideAuth(
    {
      loader: {
        provide: StsConfigLoader,
        // HttpBackend: load the config without interceptors (they depend on it).
        useFactory: (backend: HttpBackend) =>
          new StsConfigHttpLoader(
            new HttpClient(backend)
              .get<AuthSettings>('/auth-config.json')
              .pipe(map((settings) => toOidcConfig(settings, window.location.origin))),
          ),
        deps: [HttpBackend],
      },
    },
    // Completes the login redirect (?code=...) before the app starts routing.
    withAppInitializerAuthCheck(),
  );
}
