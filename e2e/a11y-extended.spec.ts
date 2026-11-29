import type { Page } from '@playwright/test'
import { expect, expectAccessible, expectNoHorizontalScroll, searchBox, test } from './fixtures'

/** WCAG 1.4.12 Text Spacing: the bookmarklet values, applied to everything. */
const TEXT_SPACING = `* {
  line-height: 1.5 !important;
  letter-spacing: 0.12em !important;
  word-spacing: 0.16em !important;
}
p { margin-block-end: 2em !important; }`

/** Controls must not cut their own label off. */
async function expectNoClippedControls(page: Page, scope = 'body') {
  const clipped = await page.locator(scope).evaluate((root) =>
    Array.from(root.querySelectorAll<HTMLElement>('button, a[href], label, select, input'))
      .filter(
        (el) =>
          el.offsetParent !== null && !el.closest('.rail, .visually-hidden') && !el.classList.contains('skip-link')
      )
      .filter((el) => el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 2)
      .filter((el) => getComputedStyle(el).overflow !== 'visible' || el.tagName === 'INPUT')
      .filter((el) => el.tagName !== 'INPUT' || (el as HTMLInputElement).value === '')
      .map((el) => `${el.tagName} "${(el.getAttribute('aria-label') ?? el.textContent ?? '').trim().slice(0, 40)}"`)
  )
  expect(clipped).toEqual([])
}

test.describe('forced colours (Windows High Contrast)', () => {
  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ forcedColors: 'active', colorScheme: 'dark' })
  })

  test('focus, selection, posters and skeletons stay visible', async ({ page }) => {
    await page.goto('/search?q=star&type=series')
    await expect(page.getByText('Showing 5 of 5 results', { exact: true })).toBeVisible()
    await expectAccessible(page)

    const checked = page.locator('.segmented__option input:checked + span')
    const border = await checked.evaluate((el) => getComputedStyle(el).borderTopStyle)
    expect(border).not.toBe('none')

    await page.locator('[data-card]').first().focus()
    const outline = await page.evaluate(() => {
      const style = getComputedStyle(document.activeElement as Element)
      return { style: style.outlineStyle, width: parseFloat(style.outlineWidth) }
    })
    expect(outline.style).not.toBe('none')
    expect(outline.width).toBeGreaterThanOrEqual(2)

    await page.goto('/search?q=star')
    const fallback = page.getByTestId('poster-fallback').first()
    await expect(fallback).toBeVisible()
    expect(await fallback.evaluate((el) => getComputedStyle(el).borderTopStyle)).not.toBe('none')
    await expectAccessible(page)
  })

  test('skeletons keep an outline while loading', async ({ page }) => {
    await page.route('https://www.omdbapi.com/**', async (route) => {
      await new Promise((r) => setTimeout(r, 1500))
      await route.fallback()
    })
    await page.goto('/search?q=star')
    const skeleton = page.locator('.card--skeleton .poster').first()
    await expect(skeleton).toBeVisible()
    expect(await skeleton.evaluate((el) => getComputedStyle(el).borderTopStyle)).not.toBe('none')
  })
})

test.describe('200% zoom (1280×800 window = 640×400 CSS px)', () => {
  test.use({ viewport: { width: 640, height: 400 } })

  test('reflows without sideways scrolling and keeps the header small', async ({ page }) => {
    for (const path of ['/', '/search?q=star', '/watchlist']) {
      await page.goto(path)
      await expect(searchBox(page)).toBeVisible()
      await expectNoHorizontalScroll(page)
      const header = await page.locator('.header').boundingBox()
      expect(header?.height ?? 0).toBeLessThanOrEqual(400 * 0.25)
    }
    await page.goto('/search?q=star&m=tt9000001')
    const dialog = page.getByRole('dialog')
    await expect(dialog.getByRole('button', { name: 'Close details' })).toBeInViewport()
    // The dialog scrolls inside itself; its content is all reachable.
    await dialog.getByRole('link', { name: /View on IMDb/ }).scrollIntoViewIfNeeded()
    await expect(dialog.getByRole('link', { name: /View on IMDb/ })).toBeInViewport()
  })
})

for (const width of [320, 1280]) {
  test.describe(`text spacing at ${width}px`, () => {
    test.use({ viewport: { width, height: 800 } })

    test('nothing is cut off or scrolls sideways', async ({ page }) => {
      await page.goto('/search?q=star')
      await expect(page.getByText('Showing 10 of 24 results', { exact: true })).toBeVisible()
      await page.addStyleTag({ content: TEXT_SPACING })
      await expectNoHorizontalScroll(page)
      await expectNoClippedControls(page)
      await page.locator('[data-card]').first().click()
      await expect(page.getByRole('dialog').getByRole('heading', { level: 2 })).toBeVisible()
      await expectNoClippedControls(page, 'dialog')
      const sideways = await page.locator('dialog').evaluate((el) => el.scrollWidth > el.clientWidth)
      expect(sideways).toBe(false)
    })
  })
}

test.describe('focus order', () => {
  test.use({ viewport: { width: 1280, height: 900 } })

  test('Tab follows the visual order: skip link, brand, search, header actions, then content', async ({ page }) => {
    await page.goto('/search?q=star')
    await expect(page.getByText('Showing 10 of 24 results', { exact: true })).toBeVisible()
    const order: string[] = []
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press('Tab')
      order.push(
        await page.evaluate(() => {
          const el = document.activeElement as HTMLInputElement
          const label = el.labels?.[0]?.textContent?.trim()
          return el.getAttribute('aria-label') ?? label ?? el.textContent?.trim().slice(0, 30) ?? el.tagName
        })
      )
    }
    expect(order[0]).toBe('Skip to content')
    expect(order[1]).toBe('Moovee home')
    expect(order[2]).toBe('Search movies and series')
    expect(order.slice(3, 7)).toEqual([
      'Watchlist',
      'Command palette',
      'Keyboard shortcuts',
      expect.stringMatching(/^Theme/)
    ])
    const firstCard = order.findIndex((name) => /Star Wars: Episode IV/.test(name))
    const allIndex = order.findIndex((name) => name === 'All')
    expect(allIndex).toBeGreaterThan(2)
    expect(firstCard === -1 || firstCard > allIndex).toBe(true)

    // Positions only ever move forward down the page, never jump back up.
    const tops = await page
      .locator('[data-card]')
      .evaluateAll((els) => els.slice(0, 6).map((e) => e.getBoundingClientRect().top))
    for (let i = 1; i < tops.length; i++) expect(tops[i]).toBeGreaterThanOrEqual((tops[i - 1] ?? 0) - 1)
  })

  test('the skip link moves focus to the main content', async ({ page }) => {
    await page.goto('/search?q=star')
    await page.keyboard.press('Tab')
    await page.keyboard.press('Enter')
    await expect(page.locator('main')).toBeFocused()
  })
})
