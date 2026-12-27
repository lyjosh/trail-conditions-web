import { expect, test } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  await page.route('**/api/auth/me', (route) => route.fulfill({ status: 401, json: {} }))
  await page.route('**/api/trails/search?*', (route) => route.fulfill({ json: { items: [], total: 0, offset: 0, limit: 12 } }))
  await page.route('**/api/trails/map?*', (route) => route.fulfill({ json: { type: 'FeatureCollection', features: [], truncated: false } }))
})

for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
  test(`navigation fits at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport)
    await page.goto('/')
    await expect(page.getByRole('heading', { name: 'Explore Washington' })).toBeVisible()
    await expect(page.getByRole('navigation', { name: 'Main navigation' })).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(viewport.width)
    await page.getByRole('button', { name: 'Use dark theme' }).click()
    await expect(page.locator('[data-theme]')).toHaveAttribute('data-theme', 'dark')
    await page.reload()
    await expect(page.getByRole('button', { name: 'Use light theme' })).toBeVisible()
  })
}

test('supports keyboard navigation and a map-free mobile list', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 })
  await page.goto('/')
  await page.keyboard.press('Tab')
  await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('main')).toBeFocused()
  const filter = page.getByRole('button', { name: 'Filters' })
  await filter.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog', { name: 'Trail filters' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(filter).toBeFocused()
  await page.getByRole('button', { name: 'List only' }).click()
  await expect(page.getByRole('button', { name: 'List only' })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('searchbox', { name: 'Search by name' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Topographic map of Washington' })).toHaveCount(0)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
})
