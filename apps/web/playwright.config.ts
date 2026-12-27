import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig } from '@playwright/test';

const envFile = fileURLToPath(new URL('../../.env', import.meta.url));
if (existsSync(envFile)) process.loadEnvFile(envFile);

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  workers: 3,
  reporter: 'list',
  use: {
    baseURL: process.env.PUBLIC_URL,
    viewport: { width: 375, height: 740 },
    screenshot: 'only-on-failure',
  },
  webServer: [
    {
      command: 'pnpm --filter @dowr/api migrate:deploy && pnpm --filter @dowr/api start',
      url: `${process.env.API_URL}/v1/health`,
      cwd: '../..',
      // Never the development data
      env: {
        DATABASE_URL: process.env.TEST_DATABASE_URL ?? '',
        REDIS_URL: process.env.TEST_REDIS_URL ?? '',
        PRO_PRICE_TND: '50',
        PAYMENT_PROVIDER: 'test',
        GOOGLE_CLIENT_ID: 'test-client',
        GOOGLE_CLIENT_SECRET: 'test-secret',
      },
      reuseExistingServer: !process.env.CI,
    },
    {
      command: 'pnpm start',
      env: {
        PRO_PRICE_TND: '50',
        SMS_ENABLED: '1',
        WHATSAPP_ENABLED: '1',
        GOOGLE_ENABLED: '1',
        CONTACT_EMAIL: 'hello@dowr.test',
        CONTACT_WHATSAPP: '+216 20 000 000',
      },
      url: `${process.env.PUBLIC_URL}/fr`,
      reuseExistingServer: !process.env.CI,
    },
  ],
});
