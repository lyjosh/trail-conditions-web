import { expect, test } from '@playwright/test'

const token = 'q'.repeat(43)

test('clears the reset fragment and submits the token in JSON', async ({ page }) => {
  await page.route('**/api/auth/me', (route) => route.fulfill({ status: 401, json: { detail: 'Authentication required' } }))
  await page.route('**/api/auth/password-reset/confirm', (route) => {
    expect(route.request().postDataJSON()).toEqual({ token, password: 'bring layers for the summit' })
    return route.fulfill({ status: 204 })
  })
  await page.goto(`/reset-password#token=${token}`)
  await expect(page).toHaveURL(/\/reset-password$/)
  await page.getByLabel('New password').fill('bring layers for the summit')
  await page.getByRole('button', { name: 'Update password' }).click()
  await expect(page.getByRole('status')).toContainText('Password updated.')
})

test('clears the verification fragment and confirms from the signed-in account', async ({ page }) => {
  await page.route('**/api/auth/me', (route) => route.fulfill({ json: {
    id: 'fixture', email: 'hiker@example.com', display_name: null, units: 'imperial', email_verified_at: null,
  } }))
  await page.route('**/api/auth/email-verification/confirm', (route) => {
    expect(route.request().postDataJSON()).toEqual({ token })
    return route.fulfill({ status: 204 })
  })
  await page.goto(`/verify-email#token=${token}`)
  await expect(page).toHaveURL(/\/verify-email$/)
  await expect(page.getByText('Confirm verification for hiker@example.com.')).toBeVisible()
  await page.getByRole('button', { name: 'Verify email' }).click()
  await expect(page.getByRole('status')).toContainText('Email verified.')
})
