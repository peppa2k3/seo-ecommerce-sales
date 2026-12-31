import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: './test/browser',
  workers: 1,
  timeout: 30000,
  use: { baseURL: 'http://127.0.0.1:3400', launchOptions: { executablePath: process.env.BROWSER_EXE || undefined, args: ['--no-sandbox','--disable-dev-shm-usage'] } },
  webServer: [
    { command: 'node test/browser/fixture-api.cjs', url: 'http://127.0.0.1:4400/healthz', reuseExistingServer: false },
    { command: 'next start -p 3400 -H 127.0.0.1', url: 'http://127.0.0.1:3400/health', env: {API_INTERNAL_URL:'http://127.0.0.1:4400'}, reuseExistingServer: false, timeout: 120000 },
  ],
});
