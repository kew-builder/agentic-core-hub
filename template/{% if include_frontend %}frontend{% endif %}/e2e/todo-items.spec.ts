import { expect, test } from './fixtures';

test('add an item and complete it', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('Nothing to do yet.')).toBeVisible();

  await page.getByLabel('New item').fill('Buy milk');
  await page.getByRole('button', { name: 'Add' }).click();

  const row = page.getByRole('listitem').filter({ hasText: 'Buy milk' });
  await expect(row).toBeVisible();
  await row.getByRole('button', { name: 'Complete' }).click();
  await expect(row).toHaveClass(/done/);
  await expect(row.getByRole('button', { name: 'Complete' })).toHaveCount(0);
});

test('server validation error shows under the field it belongs to', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('Nothing to do yet.')).toBeVisible();

  // Whitespace passes the browser's "required" check but not the server's rule:
  // the 400 must come back from the real API and land under the Title field.
  await page.getByLabel('New item').fill('   ');
  await page.getByRole('button', { name: 'Add' }).click();

  await expect(page.locator('#title-error')).toContainText(/Title/);
  await expect(page.getByLabel('New item')).toHaveAttribute('aria-invalid', 'true');
  await expect(page.getByRole('button', { name: 'Add' })).toBeEnabled();
});

test('when the API is unreachable the page shows an error and recovers on retry', async ({
  page,
}) => {
  await page.route('**/api/v1/todo-items**', (route) => route.abort('connectionrefused'));
  await page.goto('/');

  await expect(page.getByText('Could not load your items.')).toBeVisible();
  await expect(page.getByText('Cannot reach the server')).toBeVisible();
  await expect(page.getByText('Loading')).toHaveCount(0);

  await page.unroute('**/api/v1/todo-items**');
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByText('Nothing to do yet.')).toBeVisible();
});

test('when the API fails with 500 the user gets a reference to report', async ({ page }) => {
  await page.route('**/api/v1/todo-items', (route) =>
    route.request().method() === 'POST'
      ? route.fulfill({
          status: 500,
          contentType: 'application/problem+json',
          body: JSON.stringify({
            title: 'An error occurred while processing your request.',
            status: 500,
            traceId: '00-e2e-trace-01',
          }),
        })
      : route.fallback(),
  );
  await page.goto('/');
  await expect(page.getByText('Nothing to do yet.')).toBeVisible();

  await page.getByLabel('New item').fill('Buy milk');
  await page.getByRole('button', { name: 'Add' }).click();

  await expect(page.getByRole('alert').filter({ hasText: '00-e2e-trace-01' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Add' })).toBeEnabled();
});

test('signed-out users are sent to the identity provider to sign in', async ({
  anonymousPage: page,
}) => {
  await page.goto('/');

  await expect(page).toHaveURL(/\/protocol\/openid-connect\/auth/);
  await expect(page.locator('#kc-login')).toBeVisible();
});

test('the app is served with a strict Content-Security-Policy', async ({ anonymousPage: page }) => {
  const response = await page.request.get('/');
  const csp = response.headers()['content-security-policy'];

  expect(csp).toContain("script-src 'self' 'nonce-");
  expect(csp).toContain("frame-ancestors 'none'");
  expect(csp).not.toContain('unsafe-inline');
  expect(await response.text()).not.toContain('CSP_NONCE');
});

test('signing out ends the session at the identity provider', async ({ page }) => {
  await page.getByRole('button', { name: 'Sign out' }).click();

  // Keycloak ends the session, returns to the app, and the app asks for a new login.
  await expect(page).toHaveURL(/\/protocol\/openid-connect\/auth/);
  await expect(page.locator('#kc-login')).toBeVisible();
  await page.goto('/');
  await expect(page.locator('#kc-login')).toBeVisible();
});
