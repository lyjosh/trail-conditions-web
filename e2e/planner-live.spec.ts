import { expect, test } from '@playwright/test'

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
  await page.reload()
  await expect(page.getByLabel('Planned date')).toHaveValue('2027-06-20')
  await expect(page.getByLabel('Start time')).toHaveValue('08:30')
  await expect(page.getByLabel('Hiking pace')).toHaveValue('3.5')
  await expect(page.getByLabel('Personal notes')).toHaveValue('Meet at the lower parking lot')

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
