import { expect, test } from '@playwright/test'
import { expectAccessible } from './axe'
import { serveBasemapFixture } from './map-fixture'

test.beforeEach(async ({ page }) => {
  await page.route('**/api/auth/me', (route) => route.fulfill({ status: 401, json: {} }))
  await page.route('**/api/trails/search?*', (route) => route.fulfill({
    json: {
      items: [{
        slug: 'hurricane-hill', name: 'Hurricane Hill', region: 'Olympic Peninsula',
        distance_km: 5.2, elevation_gain_m: 213, longitude: -123.52, latitude: 47.98,
      }],
      total: 1, limit: 12, offset: 0,
    },
  }))
  await page.route('**/api/trails/map?*', (route) => route.fulfill({
    json: { type: 'FeatureCollection', features: [], truncated: false },
  }))
})

for (const colorScheme of ['light', 'dark'] as const) {
  test(`Explore and its filters meet automated accessibility checks in ${colorScheme} mode`, async ({ page }) => {
    await page.emulateMedia({ colorScheme })
    await page.setViewportSize({ width: 320, height: 720 })
    await page.goto('/?view=list')
    await expect(page.getByRole('link', { name: 'View Hurricane Hill details' })).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
    await expectAccessible(page)
    await page.getByRole('button', { name: 'Filters' }).click()
    await expect(page.getByRole('dialog', { name: 'Trail filters' })).toBeVisible()
    await expectAccessible(page)
    await page.keyboard.press('Escape')
    await expect(page.getByRole('button', { name: 'Filters' })).toBeFocused()
  })
}

test('moves focus and updates the page title when navigating to sign in', async ({ page }) => {
  await page.goto('/?view=list')
  await expect(page).toHaveTitle('Explore Washington | Trailmark')
  await page.getByRole('link', { name: 'Sign in' }).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('main')).toBeFocused()
  await expect(page).toHaveTitle('Sign in | Trailmark')
  await page.keyboard.press('Tab')
  await expect(page.getByRole('textbox', { name: 'Email' })).toBeFocused()
  await expectAccessible(page)
})

test('offers keyboard operable map movement controls', async ({ page }) => {
  await serveBasemapFixture(page)
  const firstViewport = page.waitForResponse((response) => new URL(response.url()).pathname === '/api/trails/map')
  await page.goto('/')
  const first = await firstViewport
  const map = page.getByRole('region', { name: 'Topographic map of Washington' })
  const movement = map.getByText('Move map', { exact: true })
  await movement.focus()
  await page.keyboard.press('Enter')
  await page.keyboard.press('Tab')
  await expect(map.getByRole('button', { name: 'Pan up' })).toBeFocused()
  const nextViewport = page.waitForResponse((response) => new URL(response.url()).pathname === '/api/trails/map' &&
    new URL(response.url()).searchParams.get('north') !== new URL(first.url()).searchParams.get('north'))
  await page.keyboard.press('Enter')
  await nextViewport
  await expectAccessible(page)
})

test('names the trip calendar, dates, and month changes for assistive technology', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-06-15T19:00:00Z'))
  await page.route('**/api/auth/me', (route) => route.fulfill({
    json: { id: 'hiker', email: 'hiker@example.com', display_name: 'Hiker', units: 'imperial' },
  }))
  await page.route('**/api/trips?*', (route) => route.fulfill({
    json: [{
      id: 'trip', planned_on: '2027-06-20', status: 'upcoming',
      trail: { name: 'Hurricane Hill', distance_km: 5.2, elevation_gain_m: 213 },
    }],
  }))
  await page.goto('/trips')
  await page.getByRole('button', { name: 'Calendar' }).click()
  const june = page.getByRole('table', { name: 'Trip calendar June 2027' })
  await expect(june.getByRole('link', { name: /Hurricane Hill\s*, Jun 20, 2027/ })).toBeVisible()
  await expectAccessible(page)
  const next = page.getByRole('button', { name: 'Next month' })
  await next.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('table', { name: 'Trip calendar July 2027' })).toBeVisible()
  await expect(next).toBeFocused()
})
