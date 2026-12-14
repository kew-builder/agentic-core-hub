# 0005 — The API issues its own JWTs (no external identity provider)

Date: 2026-12-13
Status: accepted (supersedes 0003)

## Context
The team's applications sign users in with a user name and password checked by their own
API, which then issues a JWT. Running Keycloak (ADR 0003) added a container, a realm file
and an OIDC library that nobody on the team operates or debugs. The template must generate
the pattern the team will maintain, and make it safe by default.

## Decision
- **Users live in `dbo.Users`** (`database/migrations/0002_*.sql`). Passwords are hashed
  with ASP.NET Core Identity's `PasswordHasher` (PBKDF2-HMAC-SHA512, salted, versioned,
  rehashed on login when the defaults get stronger), behind `IPasswordHasher`. Minimum
  length 12, maximum 128, no composition rules (NIST SP 800-63B).
- **Access token:** JWT signed with HMAC-SHA256 (`Jwt:SigningKey`, a secret), 15 minutes,
  claims `sub`, `unique_name`, `role`, `jti`. Validated on every request (issuer, audience,
  lifetime, key, algorithm). The browser keeps it **in memory only**.
- **Refresh token:** 256 random bits in an **HttpOnly, Secure, SameSite=Strict cookie**
  limited to `/api/v1/auth`, valid 7 days. Only its SHA-256 is stored (`dbo.RefreshTokens`).
  Every refresh **rotates** it; presenting an already-rotated token revokes every session
  of that user (it was copied). Logout revokes it and clears the cookie.
- **Brute force:** 5 wrong passwords lock the account for 15 minutes; login is rate-limited
  per client IP (`Auth:RateLimitPerMinute`, default 10). Unknown user and wrong password get
  the same message and roughly the same time (the hash is computed either way).
- **No sign-up endpoint.** Users are created with `dotnet <Api>.dll --create-user <name>`
  (password from the `CREATE_USER_PASSWORD` environment variable). Add self-service sign-up,
  password reset or MFA as features with their own spec when the product needs them.
- Responses keep the `{ success, message, data }` wrapper with real status codes:
  401 for wrong credentials / lockout / bad refresh, 429 for the rate limit.

## Consequences
- The API now owns password storage: the rules above are guarded by unit tests
  (`AuthServiceTests`), integration tests (`AuthApiTests`) and e2e. Changing them needs an ADR.
- One signing key per environment, from a secret store. Rotating it signs everyone out
  within 15 minutes (refresh still works: it does not depend on the key).
- Refresh in several tabs at the same moment can trip reuse detection and sign the user out;
  the frontend shares one refresh per tab. Accepted for now.
- Expired and revoked rows in `dbo.RefreshTokens` are not cleaned up yet: add a scheduled
  delete (`ExpiresAt < now - 30 days`) when the table grows.
- No SSO with other company systems. If that becomes a requirement, go back to an
  identity provider (ADR 0003 describes the Keycloak setup).

## Alternatives considered
- Keep Keycloak (ADR 0003): stronger feature set (MFA, SSO, password reset) but an extra
  system the team does not run today.
- ASP.NET Core Identity with its API endpoints (`MapIdentityApi`): issues opaque bearer
  tokens, not JWTs, and brings its own table schema that does not fit DB-first scripts.
- Access token in `localStorage`: simplest, but readable by any injected script.
