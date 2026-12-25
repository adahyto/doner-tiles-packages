import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testMatch: '*.spec.js',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  use: { baseURL: 'http://127.0.0.1:4321' },
  webServer: { command: 'node serve.js', url: 'http://127.0.0.1:4321' },
  projects: ['Desktop Chrome', 'Desktop Firefox', 'Desktop Safari'].map((name) => ({ name, use: devices[name] })),
});
