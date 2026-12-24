import { expect, test } from '@playwright/test'

test('loads MapLibre and offers zoom and compass controls', async ({ page }) => {
  await page.route('**/api/auth/me', (route) => route.fulfill({ status: 401, json: { detail: 'Authentication required' } }))
  await page.route('**/api/trails/search?*', (route) => route.fulfill({ json: { items: [], total: 0, offset: 0, limit: 12 } }))
  await page.goto('/')
  const map = page.getByRole('region', { name: 'Topographic map of Washington' })
  await expect(map).toHaveAttribute('data-map-ready', 'true', { timeout: 25_000 })
  await expect(map.locator('canvas')).toBeVisible()
  await map.getByRole('button', { name: 'Zoom in' }).click()
  await expect(map.getByRole('button', { name: 'Zoom out' })).toBeEnabled()
  await expect(map.getByRole('button', { name: /rotate map.*reset north/i })).toBeVisible()
  await expect(map.getByText('USGS The National Map')).toBeVisible()
})
