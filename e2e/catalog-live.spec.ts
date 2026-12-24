import { expect, test } from '@playwright/test'

test.skip(!process.env.TRAIL_LIVE_API, 'Requires the seeded Trail Conditions API')

test('searches and filters the real seeded catalog', async ({ page }) => {
  await page.goto('/')
  const results = page.getByRole('complementary', { name: 'Search results' })
  await expect(results.getByRole('link', { name: 'View Hurricane Hill details' })).toBeVisible()
  await page.getByRole('searchbox', { name: 'Search by name' }).fill('skyline')
  await expect(results.getByRole('link', { name: 'View Skyline Trail Loop details' })).toBeVisible()
  await expect(results.getByRole('link', { name: 'View Hurricane Hill details' })).toHaveCount(0)
  await page.getByRole('searchbox', { name: 'Search by name' }).clear()
  await page.getByRole('button', { name: 'Filters' }).click()
  const dialog = page.getByRole('dialog', { name: 'Trail filters' })
  await dialog.getByLabel('Region').fill('Mount Rainier')
  await dialog.getByLabel('Route type').selectOption('loop')
  await dialog.getByRole('button', { name: 'Apply filters' }).click()
  await expect(results.getByRole('link', { name: 'View Nisqually Vista Trail details' })).toBeVisible()
  await expect(results.getByRole('link', { name: 'View Skyline Trail Loop details' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Peaks', exact: true }).click()
  await expect(results.getByRole('button', { name: /Summit Mount Rainier/ })).toBeVisible()
})
