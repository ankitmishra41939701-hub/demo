import { defineConfig } from '@playwright/test';

const PORT = 3100;

export default defineConfig({
  testDir: 'e2e',
  timeout: 90_000,
  workers: 1,
  use: {
    baseURL: `http://localhost:${PORT}`,
    screenshot: 'only-on-failure',
    // Set PLAYWRIGHT_CHROMIUM_PATH to use an already installed Chromium.
    launchOptions: process.env.PLAYWRIGHT_CHROMIUM_PATH
      ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH }
      : {},
  },
  // The built server also serves the built web app.
  webServer: {
    command: 'npm run start',
    url: `http://localhost:${PORT}/health`,
    env: { PORT: String(PORT), NODE_ENV: 'production', RECONNECT_GRACE_SECONDS: '3' },
    reuseExistingServer: false,
  },
});
