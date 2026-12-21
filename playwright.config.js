// Playwright end-to-end configuration for HomeCafe.
// Run locally with: npx playwright test
// Ensure backend (http://127.0.0.1:3000) and frontend (http://localhost:3001) are running,
// or let webServer start them automatically in USE_MOCK_DB=true mode.

const { defineConfig } = require('@playwright/test');

module.exports = defineConfig({
  testDir: './e2e',
  timeout: 45_000,
  expect: {
    timeout: 10_000,
  },
  fullyParallel: false,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: process.env.E2E_BASE_URL || 'http://localhost:3001',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },
  webServer: [
    {
      command: 'node src/server.js',
      cwd: './backend',
      url: 'http://127.0.0.1:3000/api/health',
      reuseExistingServer: !process.env.CI,
      env: {
        ...process.env,
        PORT: '3000',
        USE_MOCK_DB: 'true',
        CLIENT_URL: 'http://localhost:3001',
      },
    },
    {
      command: 'npx vite --port 3001',
      cwd: './frontend',
      url: 'http://localhost:3001',
      reuseExistingServer: !process.env.CI,
    },
  ],
});
