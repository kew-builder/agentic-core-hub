import { Page, expect, test as base } from '@playwright/test';
import { randomBytes, randomUUID } from 'node:crypto';

/**
 * Tests sign in through the real Keycloak login page, as a brand-new user per test
 * (created through the Keycloak admin API with a random password), so tests never see
 * each other's data and no password is stored anywhere.
 */
interface Keycloak {
  /** e.g. http://localhost:8081 */
  origin: string;
  realm: string;
}

async function keycloakFromApp(baseURL: string): Promise<Keycloak> {
  const { authority } = (await (await fetch(`${baseURL}/auth-config.json`)).json()) as {
    authority: string;
  };
  const url = new URL(authority);
  return { origin: url.origin, realm: url.pathname.split('/').pop()! };
}

async function adminToken(kc: Keycloak): Promise<string> {
  const password = process.env['KEYCLOAK_ADMIN_PASSWORD'];
  if (!password)
    throw new Error('KEYCLOAK_ADMIN_PASSWORD is not set. Run e2e through `npm run e2e`.');
  const response = await fetch(`${kc.origin}/realms/master/protocol/openid-connect/token`, {
    method: 'POST',
    body: new URLSearchParams({
      grant_type: 'password',
      client_id: 'admin-cli',
      username: 'admin',
      password,
    }),
  });
  if (!response.ok) throw new Error(`Keycloak admin login failed: ${response.status}`);
  return ((await response.json()) as { access_token: string }).access_token;
}

export async function createUser(kc: Keycloak): Promise<{ username: string; password: string }> {
  const username = `e2e-${randomUUID()}`;
  const password = randomBytes(18).toString('base64url');
  const response = await fetch(`${kc.origin}/admin/realms/${kc.realm}/users`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${await adminToken(kc)}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      username,
      email: `${username}@example.test`,
      firstName: 'E2E',
      lastName: 'User',
      enabled: true,
      emailVerified: true,
      credentials: [{ type: 'password', value: password, temporary: false }],
    }),
  });
  if (response.status !== 201) throw new Error(`Creating Keycloak user failed: ${response.status}`);
  return { username, password };
}

export async function signIn(
  page: Page,
  user: { username: string; password: string },
): Promise<void> {
  await page.goto('/');
  await page.locator('#username').fill(user.username);
  await page.locator('#password').fill(user.password);
  await page.locator('#kc-login').click();
  await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible();
}

/** Fails the test on any Content-Security-Policy violation the page reports. */
function watchCsp(page: Page): string[] {
  const violations: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error' && /Content Security Policy/i.test(message.text())) {
      violations.push(message.text());
    }
  });
  return violations;
}

export const test = base.extend<{ keycloak: Keycloak; anonymousPage: Page }>({
  keycloak: async ({ baseURL }, use) => use(await keycloakFromApp(baseURL!)),
  /** Signed in as a fresh user. */
  page: async ({ page, keycloak }, use) => {
    const violations = watchCsp(page);
    await signIn(page, await createUser(keycloak));
    await use(page);
    expect(violations, 'Content-Security-Policy violations').toEqual([]);
  },
  /** Not signed in. */
  anonymousPage: async ({ context }, use) => {
    // Its own page: the `page` fixture above would sign in.
    const page = await context.newPage();
    const violations = watchCsp(page);
    await use(page);
    expect(violations, 'Content-Security-Policy violations').toEqual([]);
  },
});

export { expect } from '@playwright/test';
