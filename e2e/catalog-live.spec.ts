import { expect, test } from '@playwright/test'
import { expectAccessible } from './axe'
import { serveBasemapFixture } from './map-fixture'

test.skip(!process.env.TRAIL_LIVE_API, 'Requires the seeded Trail Conditions API')

test('searches and filters the real seeded catalog', async ({ page }) => {
  await serveBasemapFixture(page)
  await page.goto('/')
  const results = page.getByRole('complementary', { name: 'Search results' })
  await page.getByRole('searchbox', { name: 'Search by name' }).fill('hurricane hill')
  await expect(results.getByRole('link', { name: 'View Hurricane Hill details' })).toBeVisible()
  await page.getByRole('searchbox', { name: 'Search by name' }).fill('skyline')
  await expect(results.getByRole('link', { name: 'View Skyline Trail Loop details' })).toBeVisible()
  await expect(results.getByRole('link', { name: 'View Hurricane Hill details' })).toHaveCount(0)
  await page.getByRole('searchbox', { name: 'Search by name' }).clear()
  await page.getByRole('button', { name: 'Filters' }).click()
  const dialog = page.getByRole('dialog', { name: 'Trail filters' })
  await dialog.getByLabel('Region').fill('Mount Rainier')
  await dialog.getByLabel('Route type').selectOption('loop')
  const filteredMarkers = page.waitForResponse((response) => {
    const { pathname, searchParams } = new URL(response.url())
    return response.ok() && pathname === '/api/trails/map' && searchParams.get('mode') === 'trails' && !searchParams.has('q') &&
      searchParams.get('region') === 'Mount Rainier' && searchParams.get('route_type') === 'loop'
  })
  await dialog.getByRole('button', { name: 'Apply filters' }).click()
  await expect(results.getByRole('link', { name: 'View Nisqually Vista Trail details' })).toBeVisible()
  await expect(results.getByRole('link', { name: 'View Skyline Trail Loop details' })).toHaveCount(0)
  const { features } = await (await filteredMarkers).json() as { features: { id: string }[] }
  const ids = features.map(({ id }) => id)
  expect(ids).toContain('trailhead:nisqually-vista')
  expect(ids).not.toContain('trailhead:skyline-trail-loop')
  await page.getByRole('button', { name: 'Peaks', exact: true }).click()
  await expect(results.getByRole('button', { name: /Summit Mount Rainier/ })).toBeVisible()
})

test('restores a shared search after visiting a trail and reloading', async ({ page }) => {
  const search = '/?q=nisqually&region=Mount+Rainier&route_type=loop&view=list&sort=distance&order=desc'
  await page.goto(search)
  await page.getByRole('link', { name: 'View Nisqually Vista Trail details' }).click()
  await page.getByRole('link', { name: 'Explore trails' }).click()
  await expect(page).toHaveURL((url) => url.pathname + url.search === search)
  await page.reload()
  await expect(page.getByRole('searchbox')).toHaveValue('nisqually')
  await expect(page.getByRole('button', { name: 'Filters (2)' })).toBeVisible()
  await expect(page.getByRole('combobox', { name: 'Sort trails' })).toHaveValue('distance')
  await expect(page.getByRole('button', { name: 'List only' })).toHaveAttribute('aria-pressed', 'true')
})

test('applies a map area and an approximate browser location to the catalog', async ({ page, context }) => {
  await serveBasemapFixture(page)
  await context.grantPermissions(['geolocation'])
  await context.setGeolocation({ longitude: -121.74, latitude: 46.78 })
  await page.goto('/?q=nisqually')
  const results = page.getByRole('complementary', { name: 'Search results' })
  await page.getByRole('button', { name: 'Search this area' }).click()
  await expect(page).toHaveURL((url) => url.searchParams.has('west'))
  await expect(results.getByRole('link', { name: 'View Nisqually Vista Trail details' })).toBeVisible()
  await page.getByRole('button', { name: 'Clear search area' }).click()
  await expect(page).toHaveURL((url) => !url.searchParams.has('west'))
  await page.getByRole('button', { name: 'Near me' }).click()
  await expect(page).toHaveURL((url) => url.searchParams.get('south') === '46.55')
  await expect(results.getByRole('link', { name: 'View Nisqually Vista Trail details' })).toBeVisible()
  await page.getByRole('searchbox').fill('hurricane hill')
  await expect(results.getByText('No trails match this search.')).toBeVisible()
  await page.getByRole('button', { name: 'Clear search area' }).click()
  await expect(results.getByRole('link', { name: 'View Hurricane Hill details' })).toBeVisible()
})

test('keeps the results page in history and resets it for a new search', async ({ page }) => {
  await page.goto('/?view=list&page=2')
  const results = page.getByRole('complementary', { name: 'Search results' })
  await expect(results.getByText(/^13–24 of /)).toBeVisible()
  await page.getByRole('button', { name: 'Next results' }).click()
  await expect(page).toHaveURL((url) => url.searchParams.get('page') === '3')
  await expect(results.getByText(/^25–36 of /)).toBeVisible()
  await page.goBack()
  await expect(results.getByText(/^13–24 of /)).toBeVisible()
  await page.getByRole('searchbox').fill('nisqually')
  await expect(page).toHaveURL((url) => !url.searchParams.has('page'))
  await expect(results.getByRole('link', { name: 'View Nisqually Vista Trail details' })).toBeVisible()
})

test('selects actual routes and focuses mapped points', async ({ page }) => {
  await serveBasemapFixture(page)
  await page.goto('/')
  const map = page.getByRole('region', { name: 'Topographic map of Washington' })
  await expect(map).toHaveAttribute('data-map-ready', 'true', { timeout: 25_000 })
  const results = page.getByRole('complementary', { name: 'Search results' })
  const search = page.getByRole('searchbox', { name: 'Search by name' })
  await search.fill('hurricane hill')
  const line = page.waitForResponse((response) => response.url().includes('/trails/hurricane-hill/route') && response.ok())
  await results.getByRole('button', { name: /Hurricane Hill/ }).click()
  const description = await (await line).json()
  expect(description.geometry.type).toBe('LineString')
  expect(description.geometry.coordinates.length).toBeGreaterThan(100)
  await expect(map.getByText('Mapped hiking route')).toBeVisible()
  await expect(results.getByRole('button', { name: /Hurricane Hill/ })).toHaveAttribute('aria-pressed', 'true')

  await search.fill('skyline trail loop')
  await results.getByRole('button', { name: /Skyline Trail Loop/ }).click()
  await expect(map.getByText('Trailhead · route unavailable')).toBeVisible()
  await search.clear()

  await page.getByRole('button', { name: 'Peaks', exact: true }).click()
  const summit = results.getByRole('button', { name: /Summit Mount Rainier/ })
  const rainierViewport = page.waitForResponse((response) => {
    const url = new URL(response.url())
    return url.pathname === '/api/trails/map' && Number(url.searchParams.get('west')) > -122 &&
      Number(url.searchParams.get('east')) < -121.5 &&
      Math.abs((Number(url.searchParams.get('south')) + Number(url.searchParams.get('north'))) / 2 - 46.8528267) < 0.008 &&
      response.ok()
  })
  await summit.click()
  const features = (await (await rainierViewport).json()).features as { id: string }[]
  expect(features.some((feature) => feature.id === 'peak:mount-rainier')).toBe(true)
  await expect(map.getByText('Mount Rainier', { exact: true })).toBeVisible()
  await map.getByRole('button', { name: 'Clear selected map feature' }).click()
  await expect(summit).toHaveAttribute('aria-pressed', 'false')
  await expect(async () => {
    const canvas = map.locator('canvas')
    const size = await canvas.boundingBox()
    if (!size) throw new Error('Map canvas is unavailable')
    await canvas.click({ position: { x: size.width / 2, y: size.height / 2 } })
    await expect(summit).toHaveAttribute('aria-pressed', 'true', { timeout: 800 })
  }).toPass({ timeout: 5000 })
})


test('shows the published trail statistics, source and signed-out trip entry', async ({ page }) => {
  await page.goto('/trails/hurricane-hill')
  await expect(page.getByRole('heading', { name: 'Hurricane Hill' })).toBeVisible()
  const stats = page.getByRole('region', { name: 'Trail statistics' })
  await expect(stats.getByText('3.2 mi', { exact: true })).toBeVisible()
  await stats.getByRole('button', { name: 'Kilometers and meters' }).click()
  await expect(stats.getByText('5.2 km', { exact: true })).toBeVisible()
  await expect(stats.getByText('213 m', { exact: true })).toBeVisible()
  await expect(stats.getByText('Out & back', { exact: true })).toBeVisible()
  await expect(stats.getByRole('link', { name: 'Washington RCO Trails Database' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Map of Hurricane Hill' })).toHaveAttribute('data-map-ready', 'true', { timeout: 25_000 })
  await page.getByRole('link', { name: 'Sign in to plan' }).click()
  await expect(page).toHaveURL(/\/login$/)
})


test('registers, signs in to continue a trip, saves preferences and signs out', async ({ page }) => {
  const email = `trailmark-${Date.now()}@example.com`
  const password = 'bring layers to the mountain'
  await page.goto('/register')
  await page.getByRole('textbox', { name: 'Email' }).fill(email)
  await page.getByLabel('New password').fill(password)
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(page.getByRole('status')).toContainText('Registration request accepted')

  await page.goto('/trails/nisqually-vista')
  await page.getByRole('link', { name: 'Sign in to plan' }).click()
  await page.getByRole('textbox', { name: 'Email' }).fill(email)
  await page.getByLabel('Password').fill(password)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page).toHaveURL(/\/trips\?trail=nisqually-vista$/)
  await expect(page.getByRole('heading', { name: 'Nisqually Vista Trail' })).toBeVisible()
  await page.getByRole('link', { name: 'Account', exact: true }).click()
  await page.getByLabel('Display name').fill('Trail Tester')
  await page.getByLabel('Distance and elevation').selectOption('metric')
  await page.getByRole('button', { name: 'Save settings' }).click()
  await expect(page.getByText('Preferences saved.')).toBeVisible()
  await expectAccessible(page)
  await page.reload()
  await expect(page.getByLabel('Display name')).toHaveValue('Trail Tester')
  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page).toHaveURL(/\/login$/)
  await page.goto('/settings')
  await expect(page).toHaveURL(/\/login$/)
})


test('renders a sourced elevation chart on mobile and reports missing samples', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/trails/hurricane-hill')
  const profile = page.getByRole('region', { name: 'Elevation profile' })
  await expect(profile.getByRole('group', { name: 'Elevation versus route distance' })).toBeVisible()
  await expect(profile.locator('.recharts-area')).toBeVisible()
  await expect(profile.getByRole('definition').filter({ hasText: '3.3 mi' })).toBeVisible()
  await expect(profile.getByRole('link', { name: 'USGS 3DEP' })).toBeVisible()
  await profile.getByText('Elevation data table', { exact: true }).click()
  const samples = profile.getByRole('table', { name: 'Elevation samples along the mapped route' })
  await expect(samples.getByRole('columnheader', { name: 'Distance (mi)' })).toBeVisible()
  await page.getByRole('button', { name: 'Kilometers and meters' }).click()
  await expect(samples.getByRole('columnheader', { name: 'Elevation (m)' })).toBeVisible()
  await expect(profile.getByRole('definition').filter({ hasText: '5.3 km' })).toBeVisible()
  await expectAccessible(page)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
  await page.goto('/trails/skyline-trail-loop')
  await expect(page.getByText('An elevation profile is unavailable for this trail.')).toBeVisible()
})
