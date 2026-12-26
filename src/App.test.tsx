import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { App } from './App'
import { renderAt } from './test/render'

const hiker = { id: 'hiker', email: 'hiker@example.com', display_name: 'Hiker', units: 'imperial', email_verified_at: null }
const trail = { slug: 'hurricane-hill', name: 'Hurricane Hill', distance_km: 5.15, elevation_gain_m: 213 }
const trip = { id: 'test-trip', trail, planned_on: null, status: 'undated' }
let tripSaved = false
let hikerSignedIn = false
let fetchAccount: ReturnType<typeof vi.fn>

beforeEach(() => {
  hikerSignedIn = false
  tripSaved = false
  fetchAccount = vi.fn(async (url: string) => {
    if (url.endsWith('/auth/me')) {
      return hikerSignedIn ? Response.json(hiker) : Response.json({ detail: 'Authentication required' }, { status: 401 })
    }
    if (url.endsWith('/auth/login')) {
      hikerSignedIn = true
      return new Response(null, { status: 204 })
    }
    if (url.endsWith('/trails/hurricane-hill')) return Response.json(trail)
    if (url.includes('/trips?')) return Response.json(tripSaved ? [trip] : [])
    if (url.endsWith('/trips')) {
      tripSaved = true
      return Response.json(trip, { status: 201 })
    }
    throw new Error('Unexpected request')
  })
  vi.stubGlobal('fetch', fetchAccount)
})
afterEach(() => vi.unstubAllGlobals())

it('opens Explore for guests', async () => {
  renderAt(<App />)
  expect(await screen.findByRole('heading', { name: 'Explore Washington' })).toBeVisible()
})

it('sends a guest to login and continues to the original protected destination', async () => {
  const user = userEvent.setup()
  renderAt(<App />, '/trips?trail=hurricane-hill')
  expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeVisible()
  await user.type(screen.getByRole('textbox', { name: 'Email' }), 'hiker@example.com')
  await user.type(screen.getByLabelText('Password'), 'a reasonably long password')
  await user.click(screen.getByRole('button', { name: 'Sign in' }))
  expect(await screen.findByRole('heading', { name: 'My Trips' })).toBeVisible()
  expect(screen.getByRole('link', { name: 'Account' })).toBeVisible()
})

it('opens settings for an authenticated visitor', async () => {
  hikerSignedIn = true
  renderAt(<App />, '/settings')
  expect(await screen.findByRole('heading', { name: 'Account settings' })).toBeVisible()
  expect(screen.getByDisplayValue('Hiker')).toBeVisible()
})


it('saves a selected trail as an undated trip', async () => {
  hikerSignedIn = true
  const user = userEvent.setup()
  renderAt(<App />, '/trips?trail=hurricane-hill')
  await user.click(await screen.findByRole('button', { name: 'Save trip' }))
  expect(await screen.findByRole('heading', { name: 'Undated plans' })).toBeVisible()
  expect(screen.getByRole('link', { name: /Hurricane Hill/ })).toHaveAttribute('href', '/trips/test-trip')
})
