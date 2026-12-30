import { expect, it } from 'vitest'
import { nearbyArea, readArea, readFilters } from './explore-search'

it('keeps usable filters from a shared URL with invalid values', () => {
  const params = new URLSearchParams({
    region: ' Mount Rainier ',
    min_distance_km: '5',
    max_distance_km: '3',
    min_elevation_gain_m: '1.25',
    max_elevation_gain_m: '0',
    difficulty: 'unknown',
    route_type: 'loop',
  })
  const applied = Object.fromEntries(Object.entries(readFilters(params)).filter(([, value]) => value !== undefined))
  expect(applied).toEqual({ region: 'Mount Rainier', min_distance_km: 5, max_elevation_gain_m: 0, route_type: 'loop' })
})

it.each([
  'west=-122&south=46&north=47',
  'west=-122&south=46&east=%20&north=47',
  'west=-121&south=46&east=-122&north=47',
  'west=-122&south=46&east=-121&north=91',
])('ignores a shared area that cannot be sent to the API (%s)', (query) => {
  expect(readArea(new URLSearchParams(query))).toBeUndefined()
})

it('shares the same approximate area for readings in the same location cell', () => {
  const area = nearbyArea(-121.74, 46.78)
  expect(nearbyArea(-121.71, 46.81)).toEqual(area)

  const params = new URLSearchParams(Object.entries(area).map(([key, value]) => [key, String(value)]))
  expect(readArea(params)).toEqual(area)
  expect(area.west).toBeLessThan(-121.74)
  expect(area.east).toBeGreaterThan(-121.74)
})
