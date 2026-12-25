import { expect, it } from 'vitest'
import { altitudeInMeters, distanceInKm, distanceText, elevationText } from './format'

it('displays catalog and profile values in both systems', () => {
  expect(distanceText(5.27, 'imperial')).toBe('3.3 mi')
  expect(distanceText(5.27, 'metric')).toBe('5.3 km')
  expect(elevationText(1754.87, 'imperial')).toBe('5,757 ft')
  expect(elevationText(1754.87, 'metric')).toBe('1,755 m')
  expect(elevationText(null, 'imperial')).toBe('Unavailable')
})

it('converts imperial filter input to API units', () => {
  expect(distanceInKm(1, 'imperial')).toBeCloseTo(1.60934, 4)
  expect(altitudeInMeters(1000, 'imperial')).toBeCloseTo(304.8, 4)
})
