import { test as base } from '@playwright/test';
import { createHmac, randomUUID } from 'node:crypto';

/**
 * Real signed JWTs, validated by the API exactly like production tokens (no auth bypass).
 * Issuer, audience and key match the api service in docker-compose.yml.
 */
export function createToken(subject: string): string {
  const key = process.env['LOCAL_JWT_SIGNING_KEY'];
  if (!key) throw new Error('LOCAL_JWT_SIGNING_KEY is not set. Run e2e through `npm run e2e`.');
  const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const unsigned = `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({
    sub: subject,
    iss: 'local-dev',
    aud: 'local-dev',
    nbf: now - 60,
    iat: now,
    exp: now + 600,
  })}`;
  const signature = createHmac('sha256', Buffer.from(key, 'base64'))
    .update(unsigned)
    .digest('base64url');
  return `${unsigned}.${signature}`;
}

/** `page` signed in as a brand-new user, so tests never see each other's data. */
export const test = base.extend({
  page: async ({ page }, use) => {
    const token = createToken(`e2e-${randomUUID()}`);
    await page.addInitScript((t) => sessionStorage.setItem('access_token', t), token);
    await use(page);
  },
});

export { expect } from '@playwright/test';
