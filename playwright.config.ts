import { defineConfig, devices } from '@playwright/test';

const frontendUrl = process.env.PLAYWRIGHT_BASE_URL || 'http://127.0.0.1:5173';
const backendUrl = process.env.PLAYWRIGHT_API_URL || 'http://127.0.0.1:8000';

export default defineConfig({
  testDir: '.',
  testMatch: ['tests/e2e/**/*.spec.ts', 'ops.spec.ts'],
  timeout: 60_000,
  workers: 1,
  expect: {
    timeout: 15_000,
  },
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: 'list',
  use: {
    baseURL: frontendUrl,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: [
    {
      command: 'cmd /c ".\\.venv\\Scripts\\python.exe manage.py migrate && .\\.venv\\Scripts\\python.exe manage.py seed_smoke_data && .\\.venv\\Scripts\\python.exe manage.py runserver 127.0.0.1:8000 --noreload"',
      url: `${backendUrl}/api/products`,
      reuseExistingServer: true,
      timeout: 120_000,
    },
    {
      command: 'cmd /c npm run dev -- --host 127.0.0.1 --port 5173',
      url: frontendUrl,
      reuseExistingServer: true,
      timeout: 120_000,
    },
  ],
});
