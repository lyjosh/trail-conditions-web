import { expect, test } from '@playwright/test'
import { expectAccessible } from './axe'
import type { TripConditions } from '../src/api/trips'

test.skip(!process.env.TRAIL_LIVE_API, 'Requires the seeded Trail Conditions API')

test('plans a trip after signing in and persists edits, completion and deletion', async ({ page }) => {
  const email = `planner-${Date.now()}@example.com`
  const password = 'pack layers for the trail'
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
  await page.getByRole('button', { name: 'Save trip' }).click()
  await page.getByRole('link', { name: 'Open planner' }).click()
  await expect(page.getByRole('heading', { name: 'Nisqually Vista Trail' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Trip map of Nisqually Vista Trail' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Elevation profile' })).toBeVisible()

  await page.getByLabel('Planned date').fill('2027-06-20')
  await page.getByLabel('Start time').fill('08:30')
  await page.getByLabel('Hiking pace').fill('3.5')
  await page.getByLabel('Personal notes').fill('Meet at the lower parking lot')
  await page.getByRole('button', { name: 'Save changes' }).click()
  await expect(page.getByText('Changes saved.')).toBeVisible()
  let showForecast = true
  await page.route('**/api/trips/*/conditions', async (route) => {
    const response: TripConditions = {
      checked_at: '2027-06-20T15:00:00Z',
      current: {
        as_of: '2027-06-20T15:00:00Z', observation: null, station: null, snowpack: null,
        unavailable_components: ['nws_current', 'usda_snowpack'],
      },
      estimate: null,
      access: {
        trail_slug: 'nisqually-vista', status: 'reported_closed', access_mode: 'vehicle', source_status: 'partial',
        checked_at: '2027-06-20T15:00:00Z', source_url: 'https://www.nps.gov/mora/planyourvisit/road-status.htm', roads: [],
      },
      same_day_advice: null,
      forecast: showForecast ? { trail_slug: 'nisqually-vista', source: 'nws', updated_at: '2027-06-19T17:00:00Z',
        periods: [
          { starts_at: '2027-06-20T16:00:00Z', ends_at: '2027-06-20T17:00:00Z', temperature_c: 2,
            precipitation_probability_pct: 25, description: 'Light rain', wind_speed_min_kmh: null,
            wind_speed_max_kmh: null, wind_direction: null },
          { starts_at: '2027-06-20T17:00:00Z', ends_at: '2027-06-20T18:00:00Z', temperature_c: null,
            precipitation_probability_pct: null, description: null, wind_speed_min_kmh: null,
            wind_speed_max_kmh: null, wind_direction: null },
        ],
      } : null,
      plan: {
        planned_on: '2027-06-20', scope: 'future', estimated_moving_minutes: 60, daylight: null, daylight_window: null,
        forecast_status: showForecast ? 'stale' : 'unavailable',
        warnings: [
          { code: 'road_closed', kind: 'official_access', severity: 'critical', message: 'The official road report lists a closure.' },
          { code: 'conditions_incomplete', kind: 'data_availability', severity: 'caution', message: 'There is insufficient evidence for a trail condition rating.' },
        ],
      },
    }
    await route.fulfill({ json: response })
  })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.reload()
  await expect(page.getByLabel('Planned date')).toHaveValue('2027-06-20')
  const conditions = page.getByRole('region', { name: 'Conditions and daylight' })
  await expect(conditions.getByRole('heading', { name: 'Hourly forecast for Jun 20, 2027' })).toBeVisible()
  await expect(conditions.getByRole('region', { name: 'Hourly temperature chart' })).toBeVisible()
  await expect(conditions.getByText('This hourly forecast is stale.')).toBeVisible()
  await expect(conditions.getByText('Critical · Official access report')).toBeVisible()
  await expect(conditions.getByRole('definition').filter({ hasText: 'Reported closed' })).toBeVisible()
  await expect(conditions.getByText('Stale', { exact: true })).toBeVisible()
  await expect(conditions.getByText('Unconfirmed', { exact: true })).toBeVisible()
  await expect(conditions.getByText('Trail hazard estimates unavailable.')).toBeHidden()
  await expect(conditions.getByRole('link', { name: 'Land manager road report' })).toHaveCount(0)
  await conditions.getByText('Current weather, hazards and access details', { exact: true }).click()
  await expect(conditions.getByText('Trail hazard estimates unavailable.')).toBeVisible()
  await expect(conditions.getByRole('link', { name: 'Land manager road report' })).toBeVisible()
  await expect(conditions.getByText('Station observations unavailable.')).toBeVisible()
  await expect(conditions.getByText('Nearby snowpack unavailable.')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Suggested for today' })).toHaveCount(0)
  await conditions.getByText('Hourly forecast details', { exact: true }).click()
  await expect(conditions.getByText('Light rain', { exact: false })).toBeVisible()
  const layout = await page.evaluate(() => ({
    width: document.documentElement.scrollWidth,
    overflows: Array.from(document.querySelectorAll('body *')).flatMap((el) => {
      const right = el.getBoundingClientRect().right
      return right > innerWidth && !el.closest('.forecast-scroll, .map-shell') ? [`${el.tagName} ${el.className} ${right}`] : []
    }),
  }))
  expect(layout.width, layout.overflows.join(', ')).toBe(390)
  await expectAccessible(page)
  await expect(page.getByLabel('Start time')).toHaveValue('08:30')
  await expect(page.getByLabel('Hiking pace')).toHaveValue('3.5')
  await expect(page.getByLabel('Personal notes')).toHaveValue('Meet at the lower parking lot')

  const checklist = page.getByRole('region', { name: 'Packing checklist' })
  await checklist.getByLabel('Item name').fill('Trekking poles')
  await checklist.getByLabel('Equipment category').selectOption('personal')
  await checklist.getByRole('button', { name: 'Add item', exact: true }).click()
  await checklist.getByRole('checkbox', { name: 'Trekking poles' }).click()
  await expect(checklist.getByText('1 of 1 items packed')).toBeVisible()
  await checklist.getByRole('spinbutton', { name: 'Quantity for Trekking poles' }).fill('2')
  await checklist.getByRole('button', { name: 'Save quantity for Trekking poles' }).click()
  await checklist.getByRole('button', { name: 'Add essentials template' }).click()
  await expect(checklist.getByText('1 of 11 items packed')).toBeVisible()
  await checklist.getByRole('button', { name: 'Add essentials template' }).click()
  await expect(checklist.getByRole('button', { name: 'Add essentials template' })).toBeEnabled()
  showForecast = false
  await page.reload()
  await expect(conditions.getByText('Hourly forecast unavailable.')).toBeVisible()
  await expect(checklist.getByText('1 of 11 items packed')).toBeVisible()
  await expect(checklist.getByRole('checkbox', { name: 'Trekking poles' })).toBeChecked()
  await expect(checklist.getByRole('spinbutton', { name: 'Quantity for Trekking poles' })).toHaveValue('2')
  await checklist.getByRole('button', { name: 'Remove Trekking poles' }).click()
  await expect(checklist.getByText('0 of 10 items packed')).toBeVisible()

  await page.getByRole('button', { name: 'Mark complete' }).click()
  await expect(page.getByRole('button', { name: 'Reopen trip' })).toBeVisible()
  await page.reload()
  await page.getByRole('button', { name: 'Reopen trip' }).click()
  await expect(page.getByRole('button', { name: 'Mark complete' })).toBeVisible()

  await page.getByRole('button', { name: 'Delete trip' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Delete trip' }).click()
  await expect(page).toHaveURL(/\/trips$/)
  await expect(page.getByText('Choose a trail to start your first trip.')).toBeVisible()
})
