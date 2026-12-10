import { defineConfig, devices } from '@playwright/test'
export default defineConfig({
  testDir: './tests', timeout: 45000, fullyParallel: true, workers: 3,
  use: { baseURL: 'http://127.0.0.1:5179', trace: 'retain-on-failure' },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'], launchOptions: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : {} } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
  ],
  webServer: { command: 'npm run dev -- --host 127.0.0.1 --port 5179 --strictPort', url: 'http://127.0.0.1:5179', reuseExistingServer: false,
    env: { VITE_SUPABASE_URL: 'http://127.0.0.1:5179', VITE_SUPABASE_ANON_KEY: 'test-only', VITE_API_URL: 'http://127.0.0.1:5179/test-api' } },
})
