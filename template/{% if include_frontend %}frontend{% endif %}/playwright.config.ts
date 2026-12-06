import { defineConfig, devices } from '@playwright/test';

// Run through `npm run e2e` (e2e/run.mjs): it starts the whole stack with docker compose
// and passes E2E_BASE_URL and the JWT signing key used to sign test tokens.
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: !!process.env['CI'],
  retries: 0,
  reporter: process.env['CI'] ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: process.env['E2E_BASE_URL'] ?? 'http://localhost:8080',
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        // Optional: use an already installed Chromium instead of `npx playwright install`.
        launchOptions: {
          executablePath: process.env['PLAYWRIGHT_CHROMIUM_EXECUTABLE'] || undefined,
        },
      },
    },
  ],
});
