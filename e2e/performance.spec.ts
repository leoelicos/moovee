import type { Page } from '@playwright/test'
import { expect, searchBox, test } from './fixtures'

/** Image widths the page actually downloaded from TMDB, e.g. ['w185', 'w780']. */
function trackTmdbWidths(page: Page): string[] {
  const widths: string[] = []
  page.on('request', (request) => {
    const match = /image\.tmdb\.org\/t\/p\/(w\d+)\//.exec(request.url())
    if (match?.[1]) widths.push(match[1])
  })
  return widths
}

/** Total layout shift (CLS-style sum, ignoring shifts right after input) since the page started. */
const layoutShift = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        let total = 0
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean })[]) {
            if (!entry.hadRecentInput) total += entry.value
          }
        }).observe({ type: 'layout-shift', buffered: true })
        setTimeout(() => resolve(total), 500)
      })
  )

test.describe('responsive images', () => {
  test('a 320px phone downloads small posters and the smaller backdrop', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 })
    const widths = trackTmdbWidths(page)
    await page.goto('/')
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(page.locator('.rail img').first()).toBeVisible()
    await expect.poll(() => widths.length).toBeGreaterThan(1)
    expect(widths).toContain('w185')
    expect(widths).toContain('w780')
    expect(widths).not.toContain('w500')
    expect(widths).not.toContain('w1280')
  })

  test('a wide high-density screen gets the sharp versions', async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 })
    const page = await context.newPage()
    const { mockApis } = await import('./mocks')
    await mockApis(page)
    const widths = trackTmdbWidths(page)
    await page.goto('/')
    await expect(page.locator('.rail img').first()).toBeVisible()
    await expect.poll(() => widths.includes('w1280')).toBe(true)
    expect(widths).toContain('w342')
    expect(widths).not.toContain('w185')
    await context.close()
  })

  test('posters below the fold wait until they are scrolled near', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 })
    await page.goto('/search?q=star')
    await expect(page.locator('.results-count')).toBeVisible()
    const loading = await page
      .locator('.card img')
      .evaluateAll((imgs) => imgs.map((img) => img.getAttribute('loading')))
    expect(loading.length).toBeGreaterThan(4)
    expect(new Set(loading)).toEqual(new Set(['lazy']))
    const sizes = await page.locator('.card img').first().getAttribute('sizes')
    expect(sizes).toBeTruthy()
    // OMDb's cropped Amazon URLs become plain-width candidates; a 375px phone at 1x needs the 200px one.
    await expect
      .poll(() =>
        page
          .locator('.card img')
          .first()
          .evaluate((img: HTMLImageElement) => img.currentSrc)
      )
      .toMatch(/_V1_SX200\.jpg$/)
  })

  test('every image reserves its space (width and height set)', async ({ page }) => {
    await page.goto('/')
    await expect(page.locator('.rail img').first()).toBeVisible()
    const missing = await page
      .locator('img')
      .evaluateAll((imgs) => imgs.filter((img) => !img.getAttribute('width') || !img.getAttribute('height')).length)
    expect(missing).toBe(0)
  })
})

test.describe('layout stability', () => {
  test('home settles without layout shift', async ({ page }) => {
    await page.goto('/')
    await expect(page.locator('.rail img').first()).toBeVisible()
    expect(await layoutShift(page)).toBeLessThan(0.1)
  })

  test('search results replace skeletons without layout shift', async ({ page }) => {
    await page.goto('/')
    await searchBox(page).fill('star')
    await expect(page.locator('.results-count')).toBeVisible()
    expect(await layoutShift(page)).toBeLessThan(0.1)
  })

  test('details dialog opens without shifting the page behind it', async ({ page }) => {
    await page.goto('/search?q=star')
    await page.locator('.card').first().click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await expect(page.getByRole('dialog').getByRole('heading', { level: 2 })).toBeVisible()
    expect(await layoutShift(page)).toBeLessThan(0.1)
  })
})
