# 0003 — Keycloak as identity provider, generic OIDC client in Angular

Date: (project creation)
Status: superseded by 0005 (the API issues its own tokens)

## Context
The API must not store passwords or issue tokens (CLAUDE.md §7). It needs an identity
provider for real sign-in, and the same provider locally so development and e2e tests
exercise the real flow instead of a fake.

## Decision
- **Keycloak** is the identity provider. Locally it runs in `docker-compose.yml` with the
  realm imported from `keycloak/realm.json` (public SPA client with PKCE, audience mapper
  adding the API audience). The realm file has no users and no secrets.
- The API validates JWTs only (JwtBearer: issuer, audience, lifetime, signature) using the
  realm's discovery document. Integration tests keep signing their own tokens
  (`TestTokens`): fast, no Keycloak needed, same validation code path.
- The Angular app uses **angular-auth-oidc-client** (OIDC certified, provider-neutral), not
  keycloak-angular/keycloak-js. Code flow + PKCE, refresh tokens, tokens in sessionStorage,
  token sent to `/api/` only. Settings load at runtime from `/auth-config.json`, so one
  image runs in every environment.
- e2e tests sign in through the real Keycloak login page as a new user per test, created
  through the admin API with a random password.

## Consequences
- Switching to Entra ID or another OIDC provider = new `auth-config.json` + API Authority/audience.
  No frontend code change.
- Local stack has one more container (Keycloak, ~1 GB RAM, ~20 s start).
- Deployed Keycloak (TLS, database, backups, realm management) is an operations concern
  outside this repo. Do not reuse the local realm file as production config.

## Alternatives considered
- keycloak-angular — simpler setup, but ties the frontend to Keycloak.
- Backend-for-frontend (cookie session, tokens never in the browser) — stronger against XSS,
  more moving parts. Revisit if the app handles high-value data.
