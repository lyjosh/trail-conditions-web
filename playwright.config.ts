import { defineConfig } from '@playwright/test'

const port = Number(process.env.TRAIL_TEST_WEB_PORT ?? 4175)
const url = `http://127.0.0.1:${port}`

export default defineConfig({
  testDir: './e2e',
  use: {
    colorScheme: 'light', baseURL: url,
    launchOptions: {
      executablePath: process.env.TRAIL_TEST_BROWSER,
      args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
    },
  },
  webServer: {
    command: `node node_modules/vite/bin/vite.js --port ${port}`,
    url,
    reuseExistingServer: !process.env.CI,
  },
})
