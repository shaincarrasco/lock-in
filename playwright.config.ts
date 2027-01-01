import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:4173/lock-in/',
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    timezoneId: 'America/Chicago',
    trace: 'retain-on-failure',
    launchOptions: { ...(process.env.CHROME_PATH && { executablePath: process.env.CHROME_PATH }) },
  },
  webServer: [
    { command: 'npm run preview -- --port 4173 --strictPort', url: 'http://localhost:4173/lock-in/', reuseExistingServer: true },
    { command: 'npm run preview -- --mode ios --port 4174 --strictPort', url: 'http://localhost:4174/', reuseExistingServer: true },
  ],
})
