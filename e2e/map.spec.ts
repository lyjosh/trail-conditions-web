import { expect, test, type Page } from '@playwright/test'
import { serveBasemapFixture } from './map-fixture'

async function openMap(page: Page, withTrail = false) {
  await serveBasemapFixture(page)
  await page.route('**/api/auth/me', (route) => route.fulfill({ status: 401, json: { detail: 'Authentication required' } }))
  await page.route('**/api/trails/search?*', (route) => route.fulfill({ json: {
    items: withTrail ? [{
      slug: 'hurricane-hill', name: 'Hurricane Hill', region: 'Olympic Peninsula', longitude: -123.523, latitude: 47.976,
      distance_km: 5.2, elevation_gain_m: 213, has_route: true,
    }] : [],
    total: withTrail ? 1 : 0, offset: 0, limit: 12,
  } }))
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
  await expect(map.getByText('OpenFreeMap', { exact: true })).toBeVisible()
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
  await page.route('**/api/trails/hurricane-hill/route', (route) => route.fulfill({ json: {
    geometry: { type: 'LineString', coordinates: [[-123.523, 47.976], [-123.511, 47.981]] },
    properties: { provenance: { source: 'Route test fixture', source_url: 'https://example.com' } },
  } }))
  const map = await openMap(page, true)
  const trail = page.getByRole('button', { name: /Hurricane Hill/ })
  await trail.click()
  await expect(map.getByText('Mapped hiking route')).toBeVisible()
  const dem = page.waitForResponse((response) => response.url().includes('/terrarium/') && response.ok())
  const usgs = page.waitForRequest('**/USGSTopo/MapServer/tile/**')
  await map.getByRole('button', { name: '3D', exact: true }).click()
  await Promise.all([dem, usgs])
  await expect(map.getByRole('button', { name: '3D', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(map.getByRole('slider', { name: /map pitch/i })).toBeVisible()
  await map.getByRole('slider', { name: /map pitch/i }).fill('39')
  await expect(map.getByText('39°')).toBeVisible()
  await map.getByRole('button', { name: '2D', exact: true }).click()
  await expect(map.getByRole('slider')).toHaveCount(0)
  await expect(trail).toHaveAttribute('aria-pressed', 'true')
  await expect(map.getByText('Mapped hiking route')).toBeVisible()
})


test('returns to 2D if terrain tiles cannot load', async ({ page }) => {
  await page.route('**/terrarium/**', (route) => route.abort())
  const map = await openMap(page)
  await map.getByRole('button', { name: '3D', exact: true }).click()
  await expect(map.getByText('Elevation tiles unavailable. The 2D map is active.')).toBeVisible()
  await expect(map.getByRole('button', { name: '2D', exact: true })).toHaveAttribute('aria-pressed', 'true')
})

test('previews a trail on hover and dismisses it when the pointer leaves', async ({ page }) => {
  await page.route('**/api/trails/hurricane-hill/route', (route) => route.fulfill({ status: 404, json: {} }))
  const map = await openMap(page, true)
  await page.route('**/api/trails/map?*', (route) => route.fulfill({ json: {
    type: 'FeatureCollection', truncated: false, features: [{
      type: 'Feature', id: 'trailhead:hurricane-hill',
      geometry: { type: 'Point', coordinates: [-123.523, 47.976] },
      properties: { kind: 'trailhead', slug: 'hurricane-hill', name: 'Hurricane Hill', has_route: false },
    }],
  } }))
  await page.route('**/api/trails/search?*', (route) => route.fulfill({ json: {
    items: [{ slug: 'hurricane-hill', name: 'Hurricane Hill', distance_km: 5.2, difficulty: 'moderate' }],
    total: 1, offset: 0, limit: 100,
  } }))
  await page.getByRole('button', { name: /Hurricane Hill/ }).click()
  await expect(map.getByText('Trailhead · route unavailable')).toBeVisible()
  await map.getByRole('button', { name: 'Clear selected map feature' }).click()
  const canvas = map.locator('canvas')
  await expect(async () => {
    const box = await canvas.boundingBox()
    if (!box) throw new Error('Map canvas unavailable')
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await expect(page.getByRole('tooltip', { name: 'Hike preview' })).toBeVisible({ timeout: 1000 })
  }).toPass({ timeout: 8000 })
  const tooltip = page.getByRole('tooltip', { name: 'Hike preview' })
  await expect(tooltip).toContainText('Hurricane Hill')
  await expect(tooltip).toContainText('3.2 mi')
  await expect(tooltip).toContainText('Moderate')
  await page.keyboard.press('Escape')
  await expect(tooltip).toHaveCount(0)
  const point = await canvas.boundingBox()
  if (!point) throw new Error('Map canvas unavailable')
  await page.mouse.move(0, 0)
  await page.mouse.move(point.x + point.width / 2, point.y + point.height / 2)
  await expect(tooltip).toBeVisible()
  await page.mouse.move(0, 0)
  await expect(tooltip).toHaveCount(0)
})
