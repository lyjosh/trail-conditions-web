import { afterEach, expect, it, vi } from 'vitest'
import { request, withQuery } from './client'

afterEach(() => vi.unstubAllGlobals())

it('sends credentials and CSRF on writes and accepts 204', async () => {
  const transport = vi.fn().mockResolvedValue(new Response(null, { status: 204 }))
  vi.stubGlobal('fetch', transport)
  await expect(request('/auth/logout', { method: 'POST' })).resolves.toBeUndefined()
  const [url, options] = transport.mock.calls[0]
  expect(url).toBe('/api/auth/logout')
  expect(options.credentials).toBe('include')
  expect(options.headers.get('X-CSRF-Protection')).toBe('1')
})

it('parses GeoJSON and encodes literal searches with a zero offset', async () => {
  const body = { type: 'FeatureCollection', features: [] }
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json(body, { headers: {
    'Content-Type': 'application/geo+json',
  } })))
  expect(withQuery('/trails/search', { q: 'Si & %', offset: 0 })).toBe('/trails/search?q=Si+%26+%25&offset=0')
  await expect(request('/trails/map')).resolves.toEqual(body)
})

it('reports rate limiting without retrying automatically', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({}, { status: 429, headers: { 'Retry-After': '32' } })))
  await expect(request('/trails/search')).rejects.toMatchObject({ status: 429, retryAfter: 32 })
})

it('gives network failures an actionable error', async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('failed')))
  await expect(request('/trails/search')).rejects.toMatchObject({ status: 0 })
})
