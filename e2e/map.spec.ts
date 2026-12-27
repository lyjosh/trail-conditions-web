import { expect, test, type Page } from '@playwright/test'

async function openMap(page: Page) {
  await page.route('**/api/auth/me', (route) => route.fulfill({ status: 401, json: { detail: 'Authentication required' } }))
  await page.route('**/api/trails/search?*', (route) => route.fulfill({ json: { items: [], total: 0, offset: 0, limit: 12 } }))
  await page.route('**/api/trails/map?*', (route) => route.fulfill({ json: { type: 'FeatureCollection', features: [], truncated: false } }))
  await page.goto('/')
  const map = page.getByRole('region', { name: 'Topographic map of Washington' })
  await expect(map).toHaveAttribute('data-map-ready', 'true', { timeout: 25_000 })
  await expect(map.locator('canvas')).toBeVisible()
  return map
}

test('loads MapLibre and offers zoom and compass controls', async ({ page }) => {
  const map = await openMap(page)
  await map.getByRole('button', { name: 'Zoom in' }).click()
  await expect(map.getByRole('button', { name: 'Zoom out' })).toBeEnabled()
  await expect(map.getByRole('button', { name: /rotate map.*reset north/i })).toBeVisible()
  await expect(map.getByText('USGS The National Map')).toBeVisible()
})


test('switches to raster DEM terrain, adjusts pitch and returns to 2D', async ({ page }) => {
  const png = await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 256
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Could not create DEM fixture')
    context.fillStyle = 'rgb(128, 0, 0)'
    context.fillRect(0, 0, 256, 256)
    return canvas.toDataURL('image/png').split(',')[1]
  })
  await page.route('**/terrarium/**', (route) => route.fulfill({ contentType: 'image/png', body: Buffer.from(png, 'base64') }))
  const map = await openMap(page)
  const dem = page.waitForResponse((response) => response.url().includes('/terrarium/') && response.ok())
  await map.getByRole('button', { name: '3D', exact: true }).click()
  await dem
  await expect(map.getByRole('button', { name: '3D', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(map.getByRole('slider', { name: /map pitch/i })).toBeVisible()
  await map.getByRole('slider', { name: /map pitch/i }).fill('39')
  await expect(map.getByText('39°')).toBeVisible()
  await map.getByRole('button', { name: '2D', exact: true }).click()
  await expect(map.getByRole('slider')).toHaveCount(0)
})


test('returns to 2D if terrain tiles cannot load', async ({ page }) => {
  await page.route('**/terrarium/**', (route) => route.abort())
  const map = await openMap(page)
  await map.getByRole('button', { name: '3D', exact: true }).click()
  await expect(map.getByText('Elevation tiles unavailable. The 2D map is active.')).toBeVisible()
  await expect(map.getByRole('button', { name: '2D', exact: true })).toHaveAttribute('aria-pressed', 'true')
})
