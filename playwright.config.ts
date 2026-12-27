import { defineConfig, devices } from '@playwright/test'

// Run `npm run build` first: these tests check the built app.
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  timeout: 15_000,
  use: { baseURL: 'http://localhost:4173/HoardHerder/' },
  webServer: {
    command: 'npm run preview -- --port 4173 --strictPort',
    url: 'http://localhost:4173/HoardHerder/',
    reuseExistingServer: !process.env.CI,
  },
  projects: [
    {
      name: 'iphone',
      testMatch: ['collection.spec.ts', 'theme.spec.ts'],
      use: { ...devices['iPhone 15'], serviceWorkers: 'block' },
    },
    // Playwright only drives service workers reliably in Chromium.
    { name: 'offline', testMatch: ['offline.spec.ts', 'notch.spec.ts'], use: { ...devices['Pixel 7'] } },
  ],
})
