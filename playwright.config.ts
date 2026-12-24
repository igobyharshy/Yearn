import { defineConfig } from '@playwright/test'

/**
 * Two real people, two browsers, one local Supabase stack. Run `npm run db:start` first.
 * Set YEARN_URL to run the same test against a deployed site; it makes throwaway accounts and deletes them again.
 */
const url = process.env.YEARN_URL ?? 'http://127.0.0.1:5173'

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? 'github' : 'list',
  use: { baseURL: url, actionTimeout: 10_000, trace: 'retain-on-failure' },
  webServer: process.env.YEARN_URL ? undefined : { command: 'npm run dev', url, reuseExistingServer: true },
})
