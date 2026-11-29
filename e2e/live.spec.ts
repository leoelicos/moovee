import { expect, test } from '@playwright/test'

/**
 * Optional smoke test against a real deployment and the real APIs (uses their quota).
 * Skipped unless LIVE_URL is set, e.g. LIVE_URL=https://mooovee.vercel.app npx playwright test e2e/live.spec.ts
 */
const LIVE_URL = process.env.LIVE_URL

test.skip(!LIVE_URL, 'Set LIVE_URL to run against a deployment')

/**
 * Hide the Vercel preview toolbar, but only on the deployment's own origin: a custom header on OMDb/TMDB/YouTube
 * requests would trigger a CORS preflight those APIs reject, and every call would fail as a "network error".
 */
test.beforeEach(async ({ page }) => {
  const origin = new URL(LIVE_URL ?? 'http://localhost').origin
  await page.route(`${origin}/**`, (route) =>
    route.continue({ headers: { ...route.request().headers(), 'x-vercel-skip-toolbar': '1' } })
  )
})

test('live: trending, search and details work with real keys', async ({ page }) => {
  await page.goto(`${LIVE_URL}/`)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Trending this week' }).getByRole('link').first()).toBeVisible()
  await page.goto(`${LIVE_URL}/search?q=inception`)
  await expect(page.locator('.results-count').filter({ hasText: /Showing \d+ of [\d,]+ results/ })).toBeVisible({
    timeout: 15_000
  })
  await page.locator('[data-card]').first().click()
  await expect(page.getByRole('dialog').getByRole('heading', { level: 2 })).toBeVisible()
})
