import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './e2e',
  use: {
    colorScheme: 'light', baseURL: 'http://127.0.0.1:4175',
    launchOptions: process.env.TRAIL_TEST_BROWSER ? { executablePath: process.env.TRAIL_TEST_BROWSER } : {},
  },
  webServer: {
    command: 'node node_modules/vite/bin/vite.js --port 4175',
    url: 'http://127.0.0.1:4175',
    reuseExistingServer: !process.env.CI,
  },
})
